// «Курс закінчується» on the server: the daily job (reorderDaily, payload.config job «reorderDaily» at 11:00) finds
// shipped / received orders whose consumables run out soon (lib/reorder reorderDue over products' «Вистачає на» /
// subscription.packDays), skips buyers who already ordered those products again and phones reminded in the last
// 14 days, makes a one-off code from the shop's «знижка на повтор» discount (if set) and sends ONE message: Telegram
// (the order's buyer chat) → SMS → e-mail, as CheckoutSettings.reorder allows. The order keeps reorder {sentAt, via,
// code} (via «reordered» / «expired» = skipped for good). The message's link /checkout?reorder=<n>.<sig> refills the
// cart and the delivery form (reorderPayload for GET /next/reorder). Payload Local API, notify / sms / emails.
import { createHmac } from 'node:crypto'
import type { Payload, Where } from 'payload'

import type { CheckoutSetting, Order } from '@/payload-types'

import { siteUrl } from './checkout/drafts.server'
import { issueOneOffCode } from './discounts/oneOffCode.server'
import { formatPhone, type CheckoutForm } from './checkout/options'
import { buyerLetter } from './emails.server'
import { esc } from './html'
import { BOT } from './notify.server'
import { tellBuyer } from './buyerTelegram.server'
import { DEFAULT_LEAD_DAYS, daysWord, REORDER_REF, reorderDue, type ReorderLine } from './reorder'
import { sendSms, smsSettings } from './sms.server'
import { supplyDays } from './subscriptions'
import { timingSafeEqualStr } from './http.server'

type Settings = NonNullable<CheckoutSetting['reorder']>
type Channel = 'telegram' | 'sms' | 'email'
type Line = { product: number; variant?: number | null; quantity: number; title?: string }

const DAY = 86_400_000
const sig = (n: number) =>
  createHmac('sha256', process.env.PAYLOAD_SECRET ?? '')
    .update(`reorder:${n}`)
    .digest('hex')
    .slice(0, 16)

/** The one-click link for an order (UTM marks it as the reminder's in the order's channels). */
export const reorderLink = (orderNumber: number, via: Channel) =>
  `${siteUrl()}/checkout?reorder=${orderNumber}.${sig(orderNumber)}&utm_source=reorder&utm_medium=${via}`

/** The order of a signed reference, or null. */
async function orderOfRef(payload: Payload, ref: string) {
  const m = ref.match(REORDER_REF)
  if (!m || !timingSafeEqualStr(sig(Number(m[1])), m[2])) return null
  const { docs } = await payload.find({
    collection: 'orders',
    where: { orderNumber: { equals: Number(m[1]) } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return docs[0] ?? null
}

/** What GET /next/reorder gives the checkout: the lines still on sale (in stock, published) and the delivery form. */
export async function reorderPayload(payload: Payload, ref: string) {
  const order = await orderOfRef(payload, ref)
  if (!order) return null
  const lines = ((order.lines ?? []) as Line[]).filter(
    (l) => !(l as { gift?: boolean }).gift && l.product,
  )
  const items: { product: number; variant: number | null; quantity: number }[] = []
  for (const l of lines) {
    const p = await payload
      .findByID({
        collection: 'products',
        id: l.product,
        depth: 0,
        overrideAccess: true,
        select: { _status: true, inventory: true, enableVariants: true },
      })
      .catch(() => null)
    if (!p || p._status !== 'published') continue
    if (l.variant) {
      const v = await payload
        .findByID({
          collection: 'variants',
          id: l.variant,
          depth: 0,
          overrideAccess: true,
          select: { inventory: true },
        })
        .catch(() => null)
      if (!v || (v.inventory ?? 0) <= 0) continue
    } else if (!p.enableVariants && (p.inventory ?? 0) <= 0) continue
    items.push({
      product: l.product,
      variant: l.variant ?? null,
      quantity: Math.max(1, l.quantity),
    })
  }
  const d = order.delivery ?? {}
  const form: Partial<CheckoutForm> = {
    fullName: order.contact?.fullName ?? '',
    phone: order.contact?.phone ?? '',
    email: order.customerEmail ?? '',
    carrier: (d.carrier ?? 'np') as CheckoutForm['carrier'],
    method: (d.method ?? 'warehouse') as CheckoutForm['method'],
    city: d.city ?? '',
    cityRef: d.cityRef ?? '',
    point: d.carrier === 'ukrposhta' ? '' : (d.point ?? ''),
    pointRef: d.pointRef ?? '',
    zip: d.zip ?? '',
    street: d.street ?? '',
    house: d.house ?? '',
    apartment: d.apartment ?? '',
    payment: (order.payment?.type ?? 'cod') as CheckoutForm['payment'],
  }
  return { items, form, code: order.reorder?.code || null }
}

const mark = (
  payload: Payload,
  order: Pick<Order, 'id'>,
  reorder: { sentAt: string; via: string; code?: string | null },
) =>
  payload.update({
    collection: 'orders',
    id: order.id,
    overrideAccess: true,
    data: { reorder },
    context: { disableRevalidate: true, moneySkip: true, buyerTelegramSkip: true },
  })

/** The daily run: { sent, skipped }. `now` for tests. */
export async function reorderDaily(payload: Payload, now = new Date()) {
  const cs = await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })
  const s: Settings = cs.reorder ?? {}
  const done = { sent: 0, skipped: 0, failed: 0 }
  if (!s.enabled) return done
  const lead = Number(s.leadDays) || DEFAULT_LEAD_DAYS
  const channels: Channel[] = (
    s.channels?.length ? s.channels : ['telegram', 'sms', 'email']
  ) as Channel[]
  const sms = channels.includes('sms') ? await smsSettings(payload) : null

  const where: Where = {
    and: [
      { status: { in: ['shipped', 'completed'] } },
      { createdAt: { greater_than_equal: new Date(now.getTime() - 200 * DAY).toISOString() } },
      { createdAt: { less_than: new Date(now.getTime() - 7 * DAY).toISOString() } },
      { 'reorder.sentAt': { exists: false } },
    ],
  }
  const { docs: orders } = await payload.find({
    collection: 'orders',
    where,
    sort: 'createdAt',
    limit: 2000,
    depth: 0,
    overrideAccess: true,
  })
  if (!orders.length) return done

  // Pack days of every product in these orders
  const ids = [
    ...new Set(
      orders.flatMap((o) => ((o.lines ?? []) as Line[]).map((l) => l.product)).filter(Boolean),
    ),
  ]
  const { docs: products } = await payload.find({
    collection: 'products',
    where: { id: { in: ids } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { title: true, landing: true, subscription: true },
  })
  const daysOf = new Map(
    products.map((p) => [p.id, Number(p.subscription?.packDays) || supplyDays(p.landing?.supply)]),
  )
  const titleOf = new Map(products.map((p) => [p.id, p.title]))
  const reminded = new Set<string>()

  for (const o of orders) {
    const lines = ((o.lines ?? []) as Line[]).filter(
      (l) => l.product && !(l as { gift?: boolean }).gift,
    )
    const due = reorderDue(
      o.createdAt,
      lines.map((l): ReorderLine => ({
        product: l.product,
        quantity: l.quantity,
        days: daysOf.get(l.product) ?? null,
      })),
      lead,
    )
    if (!due || due.at > now) continue
    const at = now.toISOString()
    // Too late to matter (the job was off, or the order is old): never again
    if (now.getTime() - due.runOut.getTime() > 14 * DAY) {
      await mark(payload, o, { sentAt: at, via: 'expired' })
      done.skipped++
      continue
    }
    const phone = formatPhone(o.contact?.phone ?? '')
    // Bought these again since (any later order of the phone with one of the products, not cancelled)
    if (phone) {
      const later = await payload.find({
        collection: 'orders',
        where: {
          and: [
            { 'contact.phone': { equals: phone } },
            { createdAt: { greater_than: o.createdAt } },
            { status: { not_equals: 'cancelled' } },
          ],
        },
        depth: 0,
        limit: 50,
        overrideAccess: true,
        select: { lines: true },
      })
      const wanted = new Set(lines.map((l) => l.product))
      if (later.docs.some((x) => ((x.lines ?? []) as Line[]).some((l) => wanted.has(l.product)))) {
        await mark(payload, o, { sentAt: at, via: 'reordered' })
        done.skipped++
        continue
      }
      // One reminder per phone in 14 days (several orders running out together)
      const recent = await payload.count({
        collection: 'orders',
        overrideAccess: true,
        where: {
          and: [
            { 'contact.phone': { equals: phone } },
            {
              'reorder.sentAt': { greater_than: new Date(now.getTime() - 14 * DAY).toISOString() },
            },
            { 'reorder.via': { in: channels } },
          ],
        },
      })
      if (reminded.has(phone) || recent.totalDocs) continue
    }

    const title = titleOf.get(due.line.product) ?? lines[0]?.title ?? 'ваш товар'
    const left = Math.max(1, Math.round((due.runOut.getTime() - now.getTime()) / DAY))
    const name = (o.contact?.fullName ?? '').split(' ')[0]
    const code = s.discountCode ? await issueOneOffCode(payload, s.discountCode) : null
    const n = o.orderNumber!
    const chat = o.contact?.telegramChat
    let via: Channel | null = null

    if (!via && channels.includes('telegram') && chat && BOT()) {
      const ok = await tellBuyer(
        chat,
        [
          `⏳ ${name ? `${esc(name)}, ` : ''}<b>${esc(title)}</b> закінчується приблизно через ${daysWord(left)}.`,
          'Повторити замовлення — в один клік, кошик і доставка вже заповнені.',
          ...(code ? [`Код <b>${esc(code)}</b> — знижка на повторне замовлення.`] : []),
        ],
        [['Повторити замовлення', reorderLink(n, 'telegram')]],
      )
      if (ok) via = 'telegram'
    }
    if (!via && sms?.enabled && phone) {
      const link = reorderLink(n, 'sms')
      const text = `${title.slice(0, 40)} закінчується за ~${daysWord(left)}. Повторити: ${link}${code ? ` Код ${code}` : ''}`
      // Viber: the link is a button, the text says the rest
      const viberText = `${name ? `${name}, ` : ''}${title} закінчується приблизно через ${daysWord(left)}. Повторити замовлення — в один клік, кошик і доставка вже заповнені.${code ? ` Код ${code} — знижка на повторне замовлення.` : ''}`
      const r = await sendSms(
        payload,
        {
          phone,
          text,
          event: 'reorder',
          orderNumber: n,
          button: { caption: 'Повторити замовлення', url: link },
          viberText,
        },
        sms,
      )
      if (r.ok) via = 'sms'
    }
    if (!via && channels.includes('email') && o.customerEmail) {
      const ok = await buyerLetter(
        payload,
        o.customerEmail,
        `${title} закінчується — повторимо?`,
        'Курс закінчується',
        [
          `${name ? `${esc(name)}, ` : ''}<b>${esc(title)}</b> із замовлення №${n} закінчується приблизно через ${daysWord(left)}.`,
          'Повторити замовлення можна в один клік: кошик і дані доставки вже заповнені.',
          ...(code ? [`Ваш код на знижку: <b>${esc(code)}</b> — він уже доданий у кошик.`] : []),
        ],
        { href: reorderLink(n, 'email'), label: 'Повторити замовлення' },
      ).catch(() => false)
      if (ok) via = 'email'
    }
    if (!via) {
      done.failed++
      continue
    }
    await mark(payload, o, { sentAt: at, via, code })
    if (phone) reminded.add(phone)
    done.sent++
  }
  return done
}
