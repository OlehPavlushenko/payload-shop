// «Відгук після отримання» on the server. reviewReceivedHook (orders beforeChange) dates «Отримане» in
// orders.reviewAsk.receivedAt; the daily job (reviewAskDaily, payload.config job «reviewAskDaily» at 12:00) asks the
// buyer `afterDays` later — ONE message per order: Telegram (the order's buyer chat) → SMS → e-mail, as
// CheckoutSettings.reviewAsk allows — with the signed link /review/<n>.<sig>, the order's products to rate (page
// app/(app)/review/[ref], reviewPagePayload). Skipped for good: already reviewed («reviewed»), too old («late»); one ask
// per phone in 14 days, never on the day after a «курс закінчується» reminder. Reviews from the link are «Підтверджена
// покупка» with the order number (lib/reviews.server); approving one with a photo sends the thank-you one-off code
// (rewardPhotoReview, from the Reviews hook; once per order). The link, the hook and the page data: ./reviewPage.server
// (re-exported). Payload Local API, notify / sms / emails, lib/reviewAsk.
import type { Payload, Where } from 'payload'

import type { CheckoutSetting, Order } from '@/payload-types'

import { tellBuyer } from './buyerTelegram.server'
import { siteUrl } from './checkout/drafts.server'
import { formatPhone } from '@/lib/phone'
import { issueOneOffCode } from './discounts/oneOffCode.server'
import { buyerLetter } from './emails.server'
import { featureOn } from './features'
import { esc } from './html'
import { BOT } from './notify.server'
import { DEFAULT_AFTER_DAYS, reviewAskState } from './reviewAsk'
import { sendSms, smsSettings } from './sms.server'
import { linesOf, reviewLink, type Channel } from './reviewPage.server'

export {
  orderOfReviewRef,
  reviewLink,
  reviewPagePayload,
  reviewReceivedHook,
} from './reviewPage.server'

type Settings = NonNullable<CheckoutSetting['reviewAsk']>
const DAY = 86_400_000
const markOrder = (
  payload: Payload,
  order: Pick<Order, 'id' | 'reviewAsk'>,
  patch: { sentAt: string; via: string },
) =>
  payload.update({
    collection: 'orders',
    id: order.id,
    overrideAccess: true,
    data: { reviewAsk: { ...(order.reviewAsk ?? {}), ...patch } },
    context: { disableRevalidate: true, moneySkip: true, buyerTelegramSkip: true },
  })

/** Send one message to the order's buyer by the first channel that works; the channel or null. */
async function reach(
  payload: Payload,
  o: Order,
  channels: Channel[],
  msg: {
    telegram: string[]
    sms: string
    subject: string
    title: string
    email: string[]
    button: string
    link: (via: Channel) => string
  },
): Promise<Channel | null> {
  const phone = formatPhone(o.contact?.phone ?? '')
  const chat = o.contact?.telegramChat
  if (channels.includes('telegram') && chat && BOT()) {
    if (await tellBuyer(chat, msg.telegram, [[msg.button, msg.link('telegram')]])) return 'telegram'
  }
  if (channels.includes('sms') && phone) {
    const sms = await smsSettings(payload)
    if (sms?.enabled) {
      const link = msg.link('sms')
      const r = await sendSms(
        payload,
        {
          phone,
          text: `${msg.sms} ${link}`,
          event: 'review',
          orderNumber: o.orderNumber!,
          button: { caption: msg.button, url: link },
          viberText: msg.sms.replace(/:$/, '.'),
        },
        sms,
      )
      if (r.ok) return 'sms'
    }
  }
  if (channels.includes('email') && o.customerEmail) {
    const ok = await buyerLetter(payload, o.customerEmail, msg.subject, msg.title, msg.email, {
      href: msg.link('email'),
      label: msg.button,
    }).catch(() => false)
    if (ok) return 'email'
  }
  return null
}

const channelsOf = (s: { channels?: string[] | null }): Channel[] =>
  (s.channels?.length ? s.channels : ['telegram', 'sms', 'email']) as Channel[]

/** The daily run: { sent, skipped, failed }. `now` for tests. */
export async function reviewAskDaily(payload: Payload, now = new Date()) {
  const done = { sent: 0, skipped: 0, failed: 0 }
  if (!featureOn('reviews')) return done
  const cs = await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })
  const s: Settings = cs.reviewAsk ?? {}
  if (!s.enabled) return done
  const afterDays = Number(s.afterDays) || DEFAULT_AFTER_DAYS
  const channels = channelsOf(s)

  const where: Where = {
    and: [
      { status: { equals: 'completed' } },
      { createdAt: { greater_than_equal: new Date(now.getTime() - 120 * DAY).toISOString() } },
      { 'reviewAsk.sentAt': { exists: false } },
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
  const asked = new Set<string>()

  for (const o of orders) {
    const state = reviewAskState(o.reviewAsk?.receivedAt ?? o.updatedAt, now, afterDays)
    if (state === 'wait') continue
    const at = now.toISOString()
    if (state === 'late') {
      await markOrder(payload, o, { sentAt: at, via: 'late' })
      done.skipped++
      continue
    }
    const lines = linesOf(o)
    const ids = [...new Set(lines.map((l) => l.product))]
    // Rated already: by this order's link, or every product by the order's e-mail
    const byEmail: Where[] = o.customerEmail
      ? [{ and: [{ email: { equals: o.customerEmail.toLowerCase() } }, { product: { in: ids } }] }]
      : []
    const { docs: reviews } = await payload.find({
      collection: 'reviews',
      where: { or: [{ orderNumber: { equals: o.orderNumber } }, ...byEmail] },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { product: true, orderNumber: true },
    })
    const rated = new Set(
      reviews.map((r) => (typeof r.product === 'object' ? r.product.id : r.product)),
    )
    if (
      !ids.length ||
      reviews.some((r) => r.orderNumber === o.orderNumber) ||
      ids.every((id) => rated.has(id))
    ) {
      await markOrder(payload, o, { sentAt: at, via: 'reviewed' })
      done.skipped++
      continue
    }
    const phone = formatPhone(o.contact?.phone ?? '')
    if (phone) {
      if (asked.has(phone)) continue
      // One ask per phone in 14 days, and not right after a «курс закінчується» reminder
      const [recentAsk, recentReorder] = await Promise.all([
        payload.count({
          collection: 'orders',
          overrideAccess: true,
          where: {
            and: [
              { 'contact.phone': { equals: phone } },
              {
                'reviewAsk.sentAt': {
                  greater_than: new Date(now.getTime() - 14 * DAY).toISOString(),
                },
              },
              { 'reviewAsk.via': { in: ['telegram', 'sms', 'email'] } },
            ],
          },
        }),
        payload.count({
          collection: 'orders',
          overrideAccess: true,
          where: {
            and: [
              { 'contact.phone': { equals: phone } },
              {
                'reorder.sentAt': { greater_than: new Date(now.getTime() - 2 * DAY).toISOString() },
              },
              { 'reorder.via': { in: ['telegram', 'sms', 'email'] } },
            ],
          },
        }),
      ])
      if (recentAsk.totalDocs || recentReorder.totalDocs) continue
    }

    const first = lines.find((l) => !rated.has(l.product))
    const title = (first?.title ?? 'ваша покупка').slice(0, 80)
    const more =
      ids.length > 1
        ? ` та ${ids.length - 1} ${ids.length - 1 === 1 ? 'інший товар' : 'інші товари'}`
        : ''
    const name = (o.contact?.fullName ?? '').split(' ')[0]
    const n = o.orderNumber!
    const photo = (s.photoDiscountCode ?? '').trim()
      ? 'За відгук із фото надішлемо код на знижку.'
      : ''
    const via = await reach(payload, o, channels, {
      telegram: [
        `${name ? `${esc(name)}, як` : 'Як'} вам <b>${esc(title)}</b>${esc(more)}?`,
        'Оцініть покупку — це хвилина, а іншим покупцям допоможе з вибором.',
        ...(photo ? [photo] : []),
      ],
      sms: `${name ? `${name}, як` : 'Як'} вам ${title.slice(0, 40)}? Оцініть покупку:`,
      subject: `Як вам ${title}?`,
      title: 'Як вам покупка?',
      email: [
        `${name ? `${esc(name)}, ` : ''}замовлення №${n} уже у вас. Як вам <b>${esc(title)}</b>${esc(more)}?`,
        'Оцініть покупку — це хвилина, а іншим покупцям допоможе з вибором.',
        ...(photo ? [photo] : []),
      ],
      button: 'Залишити відгук',
      link: (v) => reviewLink(n, v),
    })
    if (!via) {
      done.failed++
      continue
    }
    await markOrder(payload, o, { sentAt: at, via })
    if (phone) asked.add(phone)
    done.sent++
  }
  return done
}

/** A review from the link was approved: with a photo, send the thank-you code (once per order). */
export async function rewardPhotoReview(payload: Payload, reviewId: number) {
  try {
    const review = await payload.findByID({
      collection: 'reviews',
      id: reviewId,
      depth: 0,
      overrideAccess: true,
    })
    if (
      !review?.orderNumber ||
      !review.photos?.length ||
      review.reward?.sentAt ||
      review.status !== 'approved'
    )
      return null
    const cs = await payload.findGlobal({
      slug: 'checkout-settings',
      depth: 0,
      overrideAccess: true,
    })
    const s: Settings = cs.reviewAsk ?? {}
    if (!(s.photoDiscountCode ?? '').trim()) return null
    const { totalDocs } = await payload.count({
      collection: 'reviews',
      overrideAccess: true,
      where: {
        and: [
          { orderNumber: { equals: review.orderNumber } },
          { 'reward.sentAt': { exists: true } },
        ],
      },
    })
    if (totalDocs) return null
    const { docs } = await payload.find({
      collection: 'orders',
      where: { orderNumber: { equals: review.orderNumber } },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    const o = docs[0]
    if (!o) return null
    const code = await issueOneOffCode(payload, s.photoDiscountCode!)
    if (!code) return null
    const name = (o.contact?.fullName ?? '').split(' ')[0]
    const via = await reach(payload, o, channelsOf(s), {
      telegram: [
        `💚 ${name ? `${esc(name)}, д` : 'Д'}якуємо за відгук із фото — ми його опублікували!`,
        `Ваш код на знижку: <b>${esc(code)}</b> (одноразовий).`,
      ],
      sms: `Дякуємо за відгук із фото! Ваш код на знижку: ${code}. До покупок:`,
      subject: 'Дякуємо за відгук — ваш код на знижку',
      title: 'Дякуємо за відгук!',
      email: [
        `${name ? `${esc(name)}, ` : ''}ми опублікували ваш відгук із фото — дякуємо, це дуже допомагає іншим покупцям.`,
        `Ваш одноразовий код на знижку: <b>${esc(code)}</b>. Введіть його в кошику.`,
      ],
      button: 'До магазину',
      link: (v) => `${siteUrl()}/shop?utm_source=review_reward&utm_medium=${v}`,
    })
    await payload.update({
      collection: 'reviews',
      id: review.id,
      overrideAccess: true,
      data: { reward: { code, sentAt: new Date().toISOString(), via: via ?? 'failed' } },
      context: { rewardSkip: true, disableRevalidate: true },
    })
    return { code, via }
  } catch (e) {
    payload.logger.error(`[review reward] ${(e as Error).message}`)
    return null
  }
}
