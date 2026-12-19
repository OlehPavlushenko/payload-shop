// Subscriptions on the server (app «subscriptions», docs/subscriptions.md; v1 = the buyer confirms each delivery):
// - startSubscriptions: after a checkout order with subscribed lines, one subscription per interval (status «Очікує
//   оплати» for an unpaid card order, else «Активна»), the consent kept, the order marked «Підписка · 1»;
// - the buyer's signed link /subscription/<id>.<sig> (subPath / subByKey: HMAC with PAYLOAD_SECRET, no login needed);
// - act(): confirm (an ordinary order through lib/checkout/placeOrder with the subscription discount — cash on
//   delivery «Підтверджене», a card order waits for its payment), skip, move, interval, quantity, payment, pause,
//   resume, cancel (with its reason), and for managers «Дзвінок зроблено»; every step goes into the timeline;
// - subscriptionsDaily (the nightly job, payload.config): ends pauses, sends the reminder N days before (Telegram of
//   the first order's chat, e-mail, SMS when the shop's SMS are on and there is no Telegram), a second one on the day,
//   and two days after the date, by the setting, skips the delivery or asks a manager to call (Telegram alert);
// - subscriptionOrderHook (orders afterChange): the first order paid → the subscription starts; cancelled / refunded → it ends;
// - manageEndpoint: POST /api/subscriptions/:id/manage for the admin panel (job «orders»).
// Uses the Payload Local API, lib/subscriptions, lib/discounts/server, lib/checkout/placeOrder.server, lib/notify,
// lib/buyerTelegram.server, lib/emails.server, lib/sms.server.
import { KYIV_TZ } from '@/lib/dates'
import { hmac } from '@/lib/sign.server'
import type { CollectionAfterChangeHook, Payload, PayloadRequest } from 'payload'

import { can } from '@/access/roles'
import type { Media, Order, Product, Subscription } from '@/payload-types'

import { kyivDay } from '@/lib/dates'
import { fail, jsonBody, routeId } from './api.server'
import { formatUAH } from './currency'
import { featureOn } from './features'
import { esc } from './html'
import { timingSafeEqualStr } from './http.server'
import { pluralUk } from './plural'
import { siteUrl } from './checkout/drafts.server'
import { cardPayment } from './checkout/orderPay.server'
import { placeOrder } from './checkout/placeOrder.server'
import type { OrderLine } from './checkout/orderLines'
import type { CheckoutForm } from './checkout/options'
import { priceCartOnServer } from './discounts/server'
import { notify } from './notify.server'
import {
  CANCEL_REASONS,
  CONSENT_VERSION,
  consentText,
  intervalLabel,
  productSubPercent,
  subPlans,
  subRulesOf,
  type CancelReason,
  type SubPick,
  type SubRules,
} from './subscriptions'

const idOf = (v: unknown) =>
  v && typeof v === 'object' ? (v as { id: number }).id : ((v as number | null | undefined) ?? null)

// ── Days (Kyiv) ──────────────────────────────────────────────────────────────────────────────────────
const DAY = 86_400_000
export { kyivDay }
const addDays = (day: string, n: number) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10)
/** Whole days from today (Kyiv) to the date: 0 = today, negative = past. */
export const daysUntil = (date: string | null | undefined) =>
  date
    ? Math.round(
        (Date.parse(`${kyivDay(date)}T00:00:00Z`) - Date.parse(`${kyivDay()}T00:00:00Z`)) / DAY,
      )
    : 0
/** A day stored at noon UTC (the same day in Kyiv and anywhere around it). */
const dateOf = (day: string) => `${day}T12:00:00.000Z`
export const dayUk = (date: string | null | undefined) =>
  date
    ? new Date(date).toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'long',
        timeZone: KYIV_TZ,
      })
    : ''
const inDays = (n: number) =>
  n <= 0 ? 'сьогодні' : n === 1 ? 'завтра' : `через ${n} ${pluralUk(n, ['день', 'дні', 'днів'])}`

export async function subRules(payload: Payload): Promise<SubRules> {
  const s = await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })
  return subRulesOf(s.subscriptions)
}

// ── The buyer's link ─────────────────────────────────────────────────────────────────────────────────
const sig = (id: number) => hmac(`subscription:${id}`, 'base64url').slice(0, 22)
export const subPath = (id: number) => `/subscription/${id}.${sig(id)}`
export const subLink = (id: number) => `${siteUrl()}${subPath(id)}`

/** The subscription a link points at, or null (a wrong signature too). */
export async function subByKey(payload: Payload, key: unknown): Promise<Subscription | null> {
  const m = String(key ?? '').match(/^(\d{1,9})\.([\w-]{22})$/)
  if (!m || !timingSafeEqualStr(m[2], sig(Number(m[1])))) return null
  return (await payload
    .findByID({ collection: 'subscriptions', id: Number(m[1]), depth: 0, overrideAccess: true })
    .catch(() => null)) as Subscription | null
}

type Event = NonNullable<Subscription['timeline']>[number]
const event = (
  sub: Pick<Subscription, 'timeline'>,
  kind: string,
  note: string,
  by = 'Покупець',
): Event[] => [...(sub.timeline ?? []), { at: new Date().toISOString(), kind, note, by }].slice(-80)

const NO_CYCLE = { remindedAt: null, dayRemindedAt: null, needsCall: false }

// ── Start ────────────────────────────────────────────────────────────────────────────────────────────
/** After a checkout order: its subscribed lines become subscriptions (one per interval). Never throws. */
export async function startSubscriptions(
  payload: Payload,
  order: Order,
  picks: SubPick[],
  form: CheckoutForm,
  ip: string,
): Promise<Subscription[]> {
  const out: Subscription[] = []
  try {
    const lines = ((order.lines ?? []) as OrderLine[]).filter((l) => !l.gift)
    const byDays = new Map<number, SubPick[]>()
    for (const p of picks) byDays.set(p.days, [...(byDays.get(p.days) ?? []), p])
    const today = kyivDay()
    for (const [days, group] of byDays) {
      const mine = lines.filter((l) =>
        group.some((p) => p.product === l.product && p.variant === (l.variant ?? null)),
      )
      if (!mine.length) continue
      const text = consentText(`${mine.map((l) => l.title).join(', ')}, ${intervalLabel(days)}`)
      const sub = await payload.create({
        collection: 'subscriptions',
        overrideAccess: true,
        data: {
          status: form.payment === 'card' && order.paymentStatus !== 'paid' ? 'pending' : 'active',
          days,
          nextDate: dateOf(addDays(today, days)),
          lines: mine.map((l) => ({
            product: l.product,
            variant: l.variant ?? undefined,
            quantity: l.quantity,
            title: l.options ? `${l.title} (${l.options})` : l.title,
          })),
          payment: form.payment === 'cod' ? 'cod' : 'card',
          count: 1,
          originOrder: order.orderNumber,
          lastOrder: order.orderNumber,
          contact: { fullName: form.fullName, phone: form.phone, email: form.email || undefined },
          customer: idOf(order.customer) ?? undefined,
          form: { ...form, comment: '', subscribe: false },
          cycle: NO_CYCLE,
          consent: {
            version: CONSENT_VERSION,
            at: new Date().toISOString(),
            ip: ip.slice(0, 64),
            text,
          },
          timeline: [
            {
              at: new Date().toISOString(),
              kind: 'start',
              note: `Оформлено із замовленням №${order.orderNumber}`,
              by: 'Покупець',
            },
          ],
        },
      })
      out.push(sub)
    }
    if (out[0])
      await payload.update({
        collection: 'orders',
        id: order.id,
        overrideAccess: true,
        data: { subscription: { ref: out[0].id, seq: 1 } },
        context: { disableRevalidate: true },
      })
    // A letter with the link to manage it (the reminders carry it too)
    if (order.customerEmail && out.length) {
      const { buyerLetter } = await import('./emails.server')
      const s = out[0]
      void buyerLetter(
        payload,
        order.customerEmail,
        'Підписку оформлено',
        'Підписку оформлено',
        [
          `${esc(s.lines?.map((l) => l.title).join(', '))} — ${esc(intervalLabel(s.days ?? 30))}.`,
          `Наступна доставка — ${esc(dayUk(s.nextDate))}. За ${(await subRules(payload)).remindDays} дні до неї надішлемо нагадування, і замовлення створимо лише після вашого підтвердження.`,
          'Пропустити, перенести чи скасувати підписку можна будь-коли за кнопкою нижче.',
        ],
        { href: subLink(s.id), label: 'Керувати підпискою' },
      )
    }
  } catch (e) {
    payload.logger.error(`subscriptions for №${order.orderNumber}: ${(e as Error).message}`)
  }
  return out
}

// ── What the next delivery costs ─────────────────────────────────────────────────────────────────────
export type BoxLine = {
  product: number
  variant: number | null
  title: string
  slug: string
  image: string | null
  quantity: number
  price: number
  total: number
  available: boolean
}
export type Box = {
  lines: BoxLine[]
  subtotal: number
  goods: number
  discount: number
  percent: number
  errors: string[]
}

/** The subscription's box priced now, with its discount (as the order would get it). */
/** The intervals a buyer may switch this subscription to: the shop's and its products' plans (e.g. every 15 days). */
export async function intervalsOf(
  payload: Payload,
  sub: Subscription,
  rules: SubRules,
): Promise<number[]> {
  const ids = (sub.lines ?? [])
    .map((l) => (typeof l.product === 'object' ? l.product?.id : l.product))
    .filter((x): x is number => typeof x === 'number')
  const { docs } = ids.length
    ? await payload.find({
        collection: 'products',
        where: { id: { in: ids } },
        depth: 0,
        pagination: false,
        overrideAccess: true,
        select: { subscription: true, landing: true },
      })
    : { docs: [] }
  const days = new Set(rules.intervals)
  for (const p of docs)
    for (const plan of subPlans(p as Parameters<typeof subPlans>[0], rules)) days.add(plan.days)
  return [...days].sort((a, b) => a - b)
}

export async function boxOf(payload: Payload, sub: Subscription): Promise<Box> {
  const items = (sub.lines ?? [])
    .map((l) => ({
      product: idOf(l.product)!,
      variant: idOf(l.variant),
      quantity: l.quantity ?? 1,
    }))
    .filter((l) => l.product)
  const priced = await priceCartOnServer(payload, {
    items,
    subscribe: items.map((i) => ({ ...i, days: sub.days ?? 30 })),
  })
  const r = priced.result
  const rules = await subRules(payload)
  const lines: BoxLine[] = priced.lines.map((l, i) => ({
    product: l.product,
    variant: l.variant,
    title: l.options ? `${l.title} (${l.options})` : l.title,
    slug: l.slug,
    image: l.image,
    quantity: l.quantity,
    price: l.price,
    total: r.lines[i]?.total ?? l.price * l.quantity,
    available: l.inventory >= l.quantity,
  }))
  // Gone products (unpublished) are missing from priced.lines: named from the stored title
  for (const l of sub.lines ?? []) {
    if (!lines.some((x) => x.product === idOf(l.product) && x.variant === idOf(l.variant)))
      lines.push({
        product: idOf(l.product) ?? 0,
        variant: idOf(l.variant),
        title: l.title ?? 'Товар',
        slug: '',
        image: null,
        quantity: l.quantity ?? 1,
        price: 0,
        total: 0,
        available: false,
      })
  }
  const products = await payload.find({
    collection: 'products',
    where: { id: { in: items.map((i) => i.product) } },
    depth: 0,
    limit: 50,
    overrideAccess: true,
    select: { subscription: true },
  })
  const percent = Math.max(
    0,
    ...products.docs.map((p) => productSubPercent(p as Product, rules) ?? 0),
  )
  return {
    lines,
    subtotal: r.subtotal,
    goods: r.goods,
    discount: r.discountTotal,
    percent,
    errors: priced.errors,
  }
}

// ── Actions ──────────────────────────────────────────────────────────────────────────────────────────
export type ActResult =
  | {
      ok: true
      sub: Subscription
      message?: string
      order?: Order
      pay?: ReturnType<typeof cardPayment>
    }
  | { ok: false; message: string; status?: number }

export type Action =
  | { action: 'confirm' }
  | { action: 'skip' }
  | { action: 'move'; date: string }
  | { action: 'interval'; days: number }
  | { action: 'quantity'; line: number; quantity: number }
  | { action: 'payment'; payment: 'card' | 'cod' }
  | { action: 'pause'; months: number }
  | { action: 'resume' }
  | { action: 'cancel'; reason: string; note?: string; saved?: boolean }
  | { action: 'called'; note?: string }

/** One action on a subscription, by the buyer (by = «Покупець») or a manager (staff: their name). */
export async function act(
  payload: Payload,
  sub: Subscription,
  a: Action,
  opts: { by?: string; staff?: boolean; origin?: string } = {},
): Promise<ActResult> {
  const by = opts.by ?? 'Покупець'
  const rules = await subRules(payload)
  const save = async (data: Partial<Subscription>, message?: string): Promise<ActResult> => {
    const next = (await payload.update({
      collection: 'subscriptions',
      id: sub.id,
      overrideAccess: true,
      data,
    })) as Subscription
    return { ok: true, sub: next, message }
  }
  const status = sub.status ?? 'active'
  if (status === 'cancelled')
    return {
      ok: false,
      message: 'Підписку скасовано. Щоб відновити, оформіть товар підпискою ще раз.',
    }
  if (status === 'pending' && a.action !== 'cancel')
    return { ok: false, message: 'Підписка почнеться, щойно перше замовлення буде оплачене.' }
  const next = kyivDay(sub.nextDate ?? Date.now())

  switch (a.action) {
    case 'confirm':
      return renew(payload, sub, by, opts.origin)
    case 'skip': {
      if (status !== 'active') return { ok: false, message: 'Підписка на паузі.' }
      const day = addDays(next, sub.days ?? 30)
      return save(
        {
          nextDate: dateOf(day),
          cycle: NO_CYCLE,
          timeline: event(
            sub,
            'skip',
            `Пропущено доставку ${dayUk(sub.nextDate)} → наступна ${dayUk(dateOf(day))}`,
            by,
          ),
        },
        `Пропустили. Наступна доставка — ${dayUk(dateOf(day))}.`,
      )
    }
    case 'move': {
      const day = String(a.date ?? '').slice(0, 10)
      const d = daysUntil(dateOf(day))
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || d < 1 || d > 120)
        return { ok: false, message: 'Оберіть дату від завтра до 4 місяців наперед.' }
      return save(
        {
          nextDate: dateOf(day),
          status: 'active',
          pausedUntil: null,
          cycle: NO_CYCLE,
          timeline: event(sub, 'move', `Перенесено на ${dayUk(dateOf(day))}`, by),
        },
        `Перенесли на ${dayUk(dateOf(day))}.`,
      )
    }
    case 'interval': {
      const days = Math.round(Number(a.days))
      const allowed = opts.staff
        ? days >= 7 && days <= 180
        : (await intervalsOf(payload, sub, rules)).includes(days)
      if (!allowed) return { ok: false, message: 'Такого інтервалу немає.' }
      return save(
        { days, timeline: event(sub, 'interval', `Тепер ${intervalLabel(days)}`, by) },
        `Тепер ${intervalLabel(days)}.`,
      )
    }
    case 'quantity': {
      const lines = [...(sub.lines ?? [])]
      const i = Math.floor(Number(a.line))
      const q = Math.floor(Number(a.quantity))
      if (!lines[i] || !(q >= 1 && q <= 20))
        return { ok: false, message: 'Кількість — від 1 до 20.' }
      lines[i] = { ...lines[i], quantity: q }
      return save(
        { lines, timeline: event(sub, 'quantity', `${lines[i].title}: ${q} шт.`, by) },
        'Кількість змінено.',
      )
    }
    case 'payment': {
      const p = a.payment === 'cod' ? 'cod' : 'card'
      if (p === 'cod' && !rules.cod)
        return { ok: false, message: 'Підписку можна оплачувати лише карткою.' }
      const form = { ...((sub.form ?? {}) as CheckoutForm), payment: p }
      return save(
        {
          payment: p,
          form,
          timeline: event(
            sub,
            'payment',
            p === 'cod' ? 'Оплата при отриманні' : 'Оплата карткою',
            by,
          ),
        },
        'Спосіб оплати змінено.',
      )
    }
    case 'pause': {
      const months = [1, 2, 3].includes(Number(a.months)) ? Number(a.months) : 1
      const until = addDays(kyivDay(), months * 30)
      return save(
        {
          status: 'paused',
          pausedUntil: dateOf(until),
          nextDate: dateOf(until),
          cycle: NO_CYCLE,
          timeline: event(sub, 'pause', `Пауза до ${dayUk(dateOf(until))}`, by),
        },
        `Поставили на паузу до ${dayUk(dateOf(until))}. Перед відновленням нагадаємо.`,
      )
    }
    case 'resume': {
      const day = [next, addDays(kyivDay(), rules.remindDays)].sort().at(-1)!
      return save(
        {
          status: 'active',
          pausedUntil: null,
          nextDate: dateOf(day),
          cycle: NO_CYCLE,
          timeline: event(sub, 'resume', `Відновлено, доставка ${dayUk(dateOf(day))}`, by),
        },
        `Відновили. Наступна доставка — ${dayUk(dateOf(day))}.`,
      )
    }
    case 'cancel': {
      const reason = (a.reason in CANCEL_REASONS ? a.reason : 'other') as CancelReason
      const note = String(a.note ?? '')
        .trim()
        .slice(0, 300)
      const r = await save(
        {
          status: 'cancelled',
          cycle: NO_CYCLE,
          cancel: { reason, note, at: new Date().toISOString(), saved: !!a.saved },
          timeline: event(
            sub,
            'cancel',
            `Скасовано: ${CANCEL_REASONS[reason]}${note ? ` — ${note}` : ''}`,
            by,
          ),
        },
        'Підписку скасовано. Дякуємо, що були з нами!',
      )
      if (!opts.staff)
        void notify(payload, null, {
          title: '🔕 Покупець скасував підписку',
          lines: [
            ['Покупець', sub.contact?.fullName],
            ['Телефон', sub.contact?.phone],
            ['Причина', `${CANCEL_REASONS[reason]}${note ? ` — ${note}` : ''}`],
            ['Доставок', sub.count ?? 1],
          ],
          buttons: [
            ['Відкрити підписку', `${siteUrl()}/admin/collections/subscriptions/${sub.id}`],
          ],
        })
      return r
    }
    case 'called': {
      if (!opts.staff) return { ok: false, message: 'Недоступно.' }
      return save(
        {
          cycle: { ...sub.cycle, needsCall: false },
          timeline: event(
            sub,
            'call',
            `Дзвінок зроблено${a.note ? `: ${String(a.note).slice(0, 200)}` : ''}`,
            by,
          ),
        },
        'Позначено.',
      )
    }
  }
  return { ok: false, message: 'Невідома дія.' }
}

/** «Підтвердити»: the delivery as an ordinary order (placeOrder: prices, stock and the subscription discount now). */
async function renew(
  payload: Payload,
  sub: Subscription,
  by: string,
  origin = siteUrl(),
): Promise<ActResult> {
  if (sub.status !== 'active') return { ok: false, message: 'Спершу відновіть підписку.' }
  // One order per delivery: a second «Підтвердити» within two days shows the first one
  const last = [...(sub.timeline ?? [])].reverse().find((e) => e.kind === 'order')
  if (last?.at && Date.now() - Date.parse(last.at) < 2 * DAY)
    return { ok: false, message: `Цю доставку вже підтверджено: ${last.note}.` }
  const form = {
    ...((sub.form ?? {}) as CheckoutForm),
    payment: sub.payment === 'cod' ? 'cod' : 'card',
    comment: `Підписка №${sub.id}`,
  } as CheckoutForm
  const items = (sub.lines ?? []).map((l) => ({
    product: idOf(l.product)!,
    variant: idOf(l.variant),
    quantity: l.quantity ?? 1,
  }))
  const seq = (sub.count ?? 1) + 1
  const r = await placeOrder(
    payload,
    { form, items, subscribe: items.map((i) => ({ ...i, days: sub.days ?? 30 })) },
    idOf(sub.customer),
    undefined,
    { ref: sub.id, seq, confirmed: form.payment === 'cod' },
  )
  if (!r.ok) {
    void notify(payload, null, {
      title: '⚠️ Підписка: не вдалося створити замовлення',
      lines: [
        ['Покупець', sub.contact?.fullName],
        ['Телефон', sub.contact?.phone],
        ['Причина', r.message],
      ],
      buttons: [['Відкрити підписку', `${siteUrl()}/admin/collections/subscriptions/${sub.id}`]],
    })
    return { ok: false, status: r.status, message: r.message }
  }
  const order = r.order
  const day = addDays(
    [kyivDay(sub.nextDate ?? Date.now()), kyivDay()].sort().at(-1)!,
    sub.days ?? 30,
  )
  const saved = (await payload.update({
    collection: 'subscriptions',
    id: sub.id,
    overrideAccess: true,
    data: {
      count: seq,
      lastOrder: order.orderNumber,
      nextDate: dateOf(day),
      cycle: NO_CYCLE,
      timeline: event(sub, 'order', `Замовлення №${order.orderNumber}`, by),
    },
  })) as Subscription
  // As the checkout does: the buyer's letter / SMS for a cash order (a card one — once paid), the managers' alert
  if (form.payment !== 'card') {
    const [{ orderPlaced }, { smsOrderPlaced }] = await Promise.all([
      import('./emails.server'),
      import('./smsOrders.server'),
    ])
    void orderPlaced(payload, order)
    smsOrderPlaced(payload, order)
  }
  void notify(payload, 'newOrder', {
    title: `🔁 Підписка: замовлення №${order.orderNumber}`,
    lines: [
      ['Покупець', order.contact?.fullName],
      ['Телефон', order.contact?.phone],
      ['Доставка', order.delivery?.summary],
      ['Оплата', form.payment === 'card' ? 'картка (чекаємо оплату)' : 'при отриманні'],
      ['Сума', formatUAH(order.amount ?? 0)],
      ['Підтвердив', by],
    ],
    buttons: [['Відкрити замовлення', `${siteUrl()}/admin/collections/orders/${order.id}`]],
  })
  const pay =
    form.payment === 'card' && (order.amount ?? 0) > 0 ? cardPayment(order, origin) : undefined
  return { ok: true, sub: saved, order, pay, message: `Замовлення №${order.orderNumber} створено.` }
}

// ── Reminders ────────────────────────────────────────────────────────────────────────────────────────
/** The first order's Telegram chat (the buyer pressed «Статус у Telegram» there). */
async function chatOf(payload: Payload, sub: Subscription) {
  if (!sub.originOrder) return null
  const { docs } = await payload.find({
    collection: 'orders',
    where: { orderNumber: { equals: sub.originOrder } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    select: { contact: true },
  })
  return docs[0]?.contact?.telegramChat ?? null
}

/** The reminder over every channel the buyer has; returns the channels used. */
export async function remind(
  payload: Payload,
  sub: Subscription,
  kind: 'before' | 'today' | 'resume',
): Promise<string[]> {
  const used: string[] = []
  const box = await boxOf(payload, sub)
  const link = subLink(sub.id)
  const when = inDays(daysUntil(sub.nextDate))
  const what = box.lines
    .map((l) => `${l.title}${l.quantity > 1 ? ` × ${l.quantity}` : ''}`)
    .join(', ')
  const sum = `${formatUAH(box.goods)}${box.percent ? ` (−${box.percent}%)` : ''}`
  const pay = sub.payment === 'cod' ? 'оплата при отриманні' : 'оплата карткою після підтвердження'
  const head =
    kind === 'today'
      ? 'Сьогодні — доставка за підпискою'
      : `Доставка за підпискою ${when}, ${dayUk(sub.nextDate)}`
  const missing = box.lines.filter((l) => !l.available).map((l) => l.title)

  const chat = await chatOf(payload, sub)
  if (chat) {
    const { tellBuyer } = await import('./buyerTelegram.server')
    const ok = await tellBuyer(
      chat,
      [
        `<b>${esc(head)}</b>`,
        esc(what),
        `До сплати: <b>${esc(sum)}</b> · ${esc(pay)}`,
        ...(missing.length
          ? [`⚠️ Зараз немає: ${esc(missing.join(', '))} — підтвердіть без нього або перенесіть.`]
          : []),
        '',
        'Підтвердіть доставку — і ми відправимо замовлення. Або перенесіть чи пропустіть її.',
      ],
      [['Підтвердити · перенести · пропустити', link]],
    )
    if (ok) used.push('telegram')
  }
  if (sub.contact?.email) {
    const { buyerLetter } = await import('./emails.server')
    const ok = await buyerLetter(
      payload,
      sub.contact.email,
      head,
      head,
      [
        `${esc(what)}.`,
        `До сплати: <b>${esc(sum)}</b> — ${esc(pay)}.`,
        ...(missing.length
          ? [`Зараз немає: ${esc(missing.join(', '))}. Можна перенести доставку.`]
          : []),
        'Підтвердіть доставку — і ми відправимо замовлення. Не підходить дата? Перенесіть або пропустіть її за тим самим посиланням.',
      ],
      { href: link, label: 'Підтвердити доставку' },
    )
    if (ok) used.push('email')
  }
  if (!used.includes('telegram')) {
    const settings = await payload.findGlobal({
      slug: 'checkout-settings',
      depth: 0,
      overrideAccess: true,
    })
    if (settings.sms?.enabled && sub.contact?.phone) {
      const { sendSms } = await import('./sms.server')
      const r = await sendSms(payload, {
        phone: sub.contact.phone,
        text: `Підписка: доставка ${kind === 'today' ? 'сьогодні' : dayUk(sub.nextDate)}, ${formatUAH(box.goods)}. Підтвердіть: ${link}`,
        event: 'subscription',
        orderNumber: sub.originOrder,
      })
      if (r.ok) used.push('sms')
    }
  }
  return used
}

/** The nightly run: pauses that end, reminders, no answer after the date. */
export async function subscriptionsDaily(payload: Payload) {
  const done = { reminded: 0, today: 0, resumed: 0, skipped: 0, calls: 0 }
  if (!featureOn('subscriptions')) return done
  const rules = await subRules(payload)
  for (let page = 1; page < 100; page++) {
    const { docs, hasNextPage } = await payload.find({
      collection: 'subscriptions',
      where: { status: { in: ['active', 'paused'] } },
      sort: 'id',
      limit: 100,
      page,
      depth: 0,
      overrideAccess: true,
    })
    for (const sub of docs as Subscription[]) {
      try {
        const save = (data: Partial<Subscription>) =>
          payload.update({ collection: 'subscriptions', id: sub.id, overrideAccess: true, data })
        const left = daysUntil(sub.nextDate)
        if (sub.status === 'paused') {
          // The pause ends: the delivery date was set to its end; the reminder goes out as usual
          if (sub.pausedUntil && daysUntil(sub.pausedUntil) <= rules.remindDays) {
            await save({
              status: 'active',
              pausedUntil: null,
              cycle: NO_CYCLE,
              timeline: event(sub, 'resume', 'Пауза закінчилась', 'Магазин'),
            })
            done.resumed++
          }
          continue
        }
        if (left <= -2 && !sub.cycle?.needsCall) {
          if (rules.noAnswer === 'skip') {
            let day = kyivDay(sub.nextDate ?? Date.now())
            while (daysUntil(dateOf(day)) < 1) day = addDays(day, sub.days ?? 30)
            await save({
              nextDate: dateOf(day),
              cycle: NO_CYCLE,
              timeline: event(
                sub,
                'skip',
                `Немає відповіді — доставку пропущено, наступна ${dayUk(dateOf(day))}`,
                'Магазин',
              ),
            })
            done.skipped++
          } else {
            await save({
              cycle: { ...sub.cycle, needsCall: true },
              timeline: event(sub, 'call', 'Покупець не підтвердив — потрібен дзвінок', 'Магазин'),
            })
            void notify(payload, null, {
              title: '📞 Підписка: потрібен дзвінок',
              lines: [
                ['Покупець', sub.contact?.fullName],
                ['Телефон', sub.contact?.phone],
                ['Доставка була', dayUk(sub.nextDate)],
              ],
              buttons: [
                ['Відкрити підписку', `${siteUrl()}/admin/collections/subscriptions/${sub.id}`],
              ],
            })
            done.calls++
          }
          continue
        }
        if (left <= rules.remindDays && !sub.cycle?.remindedAt) {
          await remind(payload, sub, 'before')
          await save({
            cycle: { ...sub.cycle, remindedAt: new Date().toISOString() },
            timeline: event(
              sub,
              'remind',
              `Нагадування: доставка ${dayUk(sub.nextDate)}`,
              'Магазин',
            ),
          })
          done.reminded++
        } else if (
          left <= 0 &&
          !sub.cycle?.dayRemindedAt &&
          sub.cycle?.remindedAt &&
          kyivDay(sub.cycle.remindedAt) !== kyivDay()
        ) {
          await remind(payload, sub, 'today')
          await save({
            cycle: { ...sub.cycle, dayRemindedAt: new Date().toISOString() },
            timeline: event(sub, 'remind', 'Нагадування в день доставки', 'Магазин'),
          })
          done.today++
        }
      } catch (e) {
        payload.logger.error(`subscription ${sub.id}: ${(e as Error).message}`)
      }
    }
    if (!hasNextPage) break
  }
  return done
}

// ── Orders hook ──────────────────────────────────────────────────────────────────────────────────────
/** Orders afterChange: the first order paid → its subscriptions start; cancelled or fully refunded → they end (a delivery: noted). */
export const subscriptionOrderHook: CollectionAfterChangeHook<Order> = ({
  doc,
  previousDoc,
  operation,
  req,
}) => {
  const ref = doc.subscription?.ref
  if (operation !== 'update' || !ref || !previousDoc) return doc
  const paid = doc.paymentStatus === 'paid' && previousDoc.paymentStatus !== 'paid'
  // A cancelled order and a fully refunded one end the same way: the buyer kept nothing from it
  const closed = (s?: string | null) => s === 'cancelled' || s === 'refunded'
  const cancelled = closed(doc.status) && !closed(previousDoc.status)
  const how = doc.status === 'refunded' ? 'повернене' : 'скасоване'
  if (!paid && !cancelled) return doc
  void (async () => {
    const payload = req.payload
    const first = (doc.subscription?.seq ?? 1) === 1
    const subs = first
      ? ((
          await payload.find({
            collection: 'subscriptions',
            where: { originOrder: { equals: doc.orderNumber } },
            limit: 10,
            depth: 0,
            overrideAccess: true,
          })
        ).docs as Subscription[])
      : [
          (await payload
            .findByID({ collection: 'subscriptions', id: ref, depth: 0, overrideAccess: true })
            .catch(() => null)) as Subscription | null,
        ].filter((s): s is Subscription => !!s)
    for (const sub of subs) {
      if (paid && first && sub.status === 'pending') {
        await payload.update({
          collection: 'subscriptions',
          id: sub.id,
          overrideAccess: true,
          data: {
            status: 'active',
            timeline: event(
              sub,
              'paid',
              `Замовлення №${doc.orderNumber} оплачено — підписка діє`,
              'Магазин',
            ),
          },
        })
      } else if (cancelled && first && (sub.count ?? 1) <= 1 && sub.status !== 'cancelled') {
        await payload.update({
          collection: 'subscriptions',
          id: sub.id,
          overrideAccess: true,
          data: {
            status: 'cancelled',
            cancel: {
              reason: 'other',
              note: `Замовлення №${doc.orderNumber} ${how}`,
              at: new Date().toISOString(),
            },
            timeline: event(
              sub,
              'cancel',
              `Замовлення №${doc.orderNumber} ${how} — підписку закрито`,
              'Магазин',
            ),
          },
        })
      } else if (cancelled) {
        await payload.update({
          collection: 'subscriptions',
          id: sub.id,
          overrideAccess: true,
          data: {
            timeline: event(
              sub,
              'order-cancel',
              `Замовлення №${doc.orderNumber} ${how}`,
              'Магазин',
            ),
          },
        })
      }
    }
  })().catch((e) =>
    req.payload.logger.error(`subscription hook №${doc.orderNumber}: ${(e as Error).message}`),
  )
  return doc
}

// ── For the buyer's page, the cabinet and the admin ─────────────────────────────────────────────────
export type SubView = {
  id: number
  key: string
  status: Subscription['status']
  days: number
  nextDate: string | null
  pausedUntil: string | null
  payment: 'card' | 'cod'
  delivery: string
  contact: { fullName: string; phone: string }
  count: number
  needsCall: boolean
  box: Box
  orders: {
    id: number
    number: number
    date: string
    amount: number
    status: string
    paid: boolean
    link: string
  }[]
  timeline: { at: string; note: string; by: string }[]
  rules: Pick<SubRules, 'intervals' | 'cod' | 'remindDays'>
}

/** Everything a page shows about a subscription. */
export async function subView(payload: Payload, sub: Subscription): Promise<SubView> {
  const [box, rules, orders] = await Promise.all([
    boxOf(payload, sub),
    subRules(payload),
    payload.find({
      collection: 'orders',
      where: {
        or: [
          { 'subscription.ref': { equals: sub.id } },
          ...(sub.originOrder ? [{ orderNumber: { equals: sub.originOrder } }] : []),
        ],
      },
      sort: '-createdAt',
      limit: 24,
      depth: 0,
      overrideAccess: true,
      select: {
        orderNumber: true,
        createdAt: true,
        amount: true,
        status: true,
        paymentStatus: true,
        accessToken: true,
      },
    }),
  ])
  const { thankYouPath } = await import('./checkout/orderPay.server')
  const form = (sub.form ?? {}) as Partial<CheckoutForm>
  const { deliveryLine } = await import('./checkout/options')
  return {
    id: sub.id,
    key: subPath(sub.id).split('/').pop()!,
    status: sub.status,
    days: sub.days ?? 30,
    nextDate: sub.nextDate ?? null,
    pausedUntil: sub.pausedUntil ?? null,
    payment: sub.payment === 'cod' ? 'cod' : 'card',
    delivery: form.carrier ? deliveryLine(form as CheckoutForm) : '',
    contact: { fullName: sub.contact?.fullName ?? '', phone: sub.contact?.phone ?? '' },
    count: sub.count ?? 1,
    needsCall: !!sub.cycle?.needsCall,
    box,
    orders: orders.docs.map((o) => ({
      id: o.id,
      number: o.orderNumber ?? 0,
      date: o.createdAt,
      amount: o.amount ?? 0,
      status: o.status ?? 'processing',
      paid: o.paymentStatus === 'paid',
      link: thankYouPath(o as Order),
    })),
    timeline: [...(sub.timeline ?? [])]
      .reverse()
      .map((e) => ({ at: e.at ?? '', note: e.note ?? '', by: e.by ?? '' })),
    rules: {
      intervals: await intervalsOf(payload, sub, rules),
      cod: rules.cod,
      remindDays: rules.remindDays,
    },
  }
}

/** The buyer's subscriptions (the cabinet): by account or the account's e-mail. */
export async function buyerSubscriptions(
  payload: Payload,
  user: { id: number; email?: string | null },
) {
  const { docs } = await payload.find({
    collection: 'subscriptions',
    where: {
      or: [
        { customer: { equals: user.id } },
        ...(user.email ? [{ 'contact.email': { equals: user.email.toLowerCase() } }] : []),
      ],
    },
    sort: '-createdAt',
    limit: 20,
    depth: 0,
    overrideAccess: true,
  })
  return docs as Subscription[]
}

export const lineImage = (m: unknown) =>
  m && typeof m === 'object' ? ((m as Media).url ?? null) : null

/** POST /api/subscriptions/:id/manage { action, … } — the admin panel (job «orders»). */
export async function manageEndpoint(req: PayloadRequest): Promise<Response> {
  if (!can(req.user, 'orders')) return fail('Доступ заборонено', 403)
  const id = routeId(req)
  if (!id) return fail('Не знайдено', 404)
  const sub = (await req.payload
    .findByID({ collection: 'subscriptions', id, depth: 0, overrideAccess: true })
    .catch(() => null)) as Subscription | null
  if (!sub) return fail('Не знайдено', 404)
  const body = (await jsonBody(req)) as Action | { action: 'view' | 'remind' }
  if (body.action === 'view')
    return Response.json({ ok: true, view: await subView(req.payload, sub) })
  if (body.action === 'remind') {
    const used = await remind(req.payload, sub, 'before')
    await req.payload.update({
      collection: 'subscriptions',
      id,
      overrideAccess: true,
      data: {
        timeline: event(
          sub,
          'remind',
          `Нагадування надіслано вручну (${used.join(', ') || 'немає каналу'})`,
          nameOf(req.user),
        ),
      },
    })
    return Response.json({
      ok: true,
      message: used.length
        ? `Надіслано: ${used.join(', ')}.`
        : 'Немає куди надіслати: ні Telegram, ні e-mail, ні SMS.',
      view: await subView(
        req.payload,
        (await req.payload.findByID({
          collection: 'subscriptions',
          id,
          depth: 0,
          overrideAccess: true,
        })) as Subscription,
      ),
    })
  }
  const r = await act(req.payload, sub, body as Action, { by: nameOf(req.user), staff: true })
  if (!r.ok) return fail(r.message, r.status ?? 400)
  return Response.json({
    ok: true,
    message: r.message,
    order: r.order ? { id: r.order.id, number: r.order.orderNumber } : null,
    view: await subView(req.payload, r.sub),
  })
}

const nameOf = (user: unknown) => {
  const u = user as { name?: string | null; email?: string | null } | null
  return u?.name || u?.email || 'Менеджер'
}
