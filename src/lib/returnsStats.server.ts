// «Повернення покупців» for the admin's «Аналітика» (server only): what the shop's own messages bring back in a period.
// - «Курс закінчується» (lib/reorder.server): reminders sent (orders.reorder.sentAt, by channel), orders that came by
//   the reminder's link (source.utmSource «reorder», not cancelled / refunded) and their sum, one-off codes used.
// - «Відгук після отримання» (lib/reviewAsk.server): asks sent (orders.reviewAsk.sentAt), reviews left from the link
//   (reviews.orderNumber), with photos, thank-you codes sent (reviews.reward.sentAt) and used.
// Small counts through the Payload Local API (reminders are a handful a day). Codes are matched by the settings'
// discount code prefix («REPEAT-…», «PHOTO-…»). Amounts in kopecks.
import type { Payload } from 'payload'

const SENT = ['telegram', 'sms', 'email'] as const
export type ReturnsStats = {
  reorder: {
    on: boolean
    sent: number
    byChannel: Record<(typeof SENT)[number], number>
    back: number
    sum: number
    codesUsed: number
  }
  review: {
    on: boolean
    asked: number
    reviews: number
    photos: number
    rewards: number
    rewardsUsed: number
  }
}

async function codesUsed(payload: Payload, prefix: string | null | undefined, fromIso: string) {
  const p = (prefix ?? '').trim().toUpperCase()
  if (!p) return 0
  const { totalDocs } = await payload.count({
    collection: 'discount-codes',
    overrideAccess: true,
    where: {
      and: [
        { code: { like: `${p}-` } },
        { timesUsed: { greater_than: 0 } },
        { updatedAt: { greater_than_equal: fromIso } },
      ],
    },
  })
  return totalDocs
}

export async function returnsStats(payload: Payload, fromIso: string): Promise<ReturnsStats> {
  const cs = await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })
  const since = { greater_than_equal: fromIso }

  const [reminded, back, asked, reviews] = await Promise.all([
    payload.find({
      collection: 'orders',
      where: { and: [{ 'reorder.sentAt': since }, { 'reorder.via': { in: [...SENT] } }] },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { reorder: true },
    }),
    payload.find({
      collection: 'orders',
      where: {
        and: [
          { createdAt: since },
          { 'source.utmSource': { equals: 'reorder' } },
          { status: { not_in: ['cancelled', 'refunded'] } },
        ],
      },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { amount: true },
    }),
    payload.count({
      collection: 'orders',
      overrideAccess: true,
      where: { and: [{ 'reviewAsk.sentAt': since }, { 'reviewAsk.via': { in: [...SENT] } }] },
    }),
    payload.find({
      collection: 'reviews',
      where: { and: [{ createdAt: since }, { orderNumber: { exists: true } }] },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { photos: true, reward: true },
    }),
  ])

  const byChannel = { telegram: 0, sms: 0, email: 0 }
  for (const o of reminded.docs) {
    const v = o.reorder?.via as keyof typeof byChannel
    if (v in byChannel) byChannel[v]++
  }
  return {
    reorder: {
      on: !!cs.reorder?.enabled,
      sent: reminded.docs.length,
      byChannel,
      back: back.docs.length,
      sum: back.docs.reduce((s, o) => s + (o.amount ?? 0), 0),
      codesUsed: await codesUsed(payload, cs.reorder?.discountCode, fromIso),
    },
    review: {
      on: !!cs.reviewAsk?.enabled,
      asked: asked.totalDocs,
      reviews: reviews.docs.length,
      photos: reviews.docs.filter((r) => r.photos?.length).length,
      rewards: reviews.docs.filter((r) => r.reward?.sentAt && r.reward.via !== 'failed').length,
      rewardsUsed: await codesUsed(payload, cs.reviewAsk?.photoDiscountCode, fromIso),
    },
  }
}
