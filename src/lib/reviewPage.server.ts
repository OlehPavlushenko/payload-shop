// «Відгук після отримання», the page side (lib/reviewAsk.server sends the asks): the signed link /review/<n>.<sig> with
// the ask's channel in UTM, the orders hook that dates «Отримане», the order behind a link (forged ones open nothing)
// and what the page app/(app)/review/[ref] shows — the order's products to rate, which are rated, the photo reward.
// Payload Local API, lib/sign.server.
import type { CollectionBeforeChangeHook, Payload } from 'payload'

import { hmac } from '@/lib/sign.server'
import type { Media, Order } from '@/payload-types'

import { siteUrl } from './checkout/drafts.server'
import { timingSafeEqualStr } from './http.server'
import { REVIEW_REF } from './reviewAsk'

export type Channel = 'telegram' | 'sms' | 'email'
export type Line = {
  product: number
  variant?: number | null
  quantity: number
  title?: string
  gift?: boolean
}

const sig = (n: number) => hmac(`review:${n}`, 'hex').slice(0, 16)

/** The order's review page (UTM marks the ask's channel). */
export const reviewLink = (orderNumber: number, via: Channel) =>
  `${siteUrl()}/review/${orderNumber}.${sig(orderNumber)}?utm_source=review_ask&utm_medium=${via}`

/** orders beforeChange: the first time an order becomes «Отримане», date it (the ask counts from here). */
export const reviewReceivedHook: CollectionBeforeChangeHook = ({
  data,
  originalDoc,
  operation,
}) => {
  if (operation !== 'update' || !originalDoc) return data
  const status = data.status ?? originalDoc.status
  if (
    status === 'completed' &&
    originalDoc.status !== 'completed' &&
    !originalDoc.reviewAsk?.receivedAt
  ) {
    data.reviewAsk = {
      ...(originalDoc.reviewAsk ?? {}),
      ...(data.reviewAsk ?? {}),
      receivedAt: new Date().toISOString(),
    }
  }
  return data
}

/** The order behind a signed reference (only received ones), or null. */
export async function orderOfReviewRef(payload: Payload, ref: string) {
  const m = ref.match(REVIEW_REF)
  if (!m || !timingSafeEqualStr(sig(Number(m[1])), m[2])) return null
  const { docs } = await payload.find({
    collection: 'orders',
    where: { orderNumber: { equals: Number(m[1]) } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const o = docs[0]
  return o && (o.status === 'completed' || o.status === 'shipped') ? o : null
}

export const linesOf = (o: Pick<Order, 'lines'>) =>
  ((o.lines ?? []) as Line[]).filter((l) => l.product && !l.gift)

/** What the review page shows: the order's products (once each), which are rated already, and the photo reward. */
export async function reviewPagePayload(payload: Payload, ref: string) {
  const order = await orderOfReviewRef(payload, ref)
  if (!order) return null
  const ids = [...new Set(linesOf(order).map((l) => l.product))]
  const [{ docs: products }, { docs: reviews }, cs] = await Promise.all([
    payload.find({
      collection: 'products',
      where: { and: [{ id: { in: ids } }, { _status: { equals: 'published' } }] },
      pagination: false,
      depth: 1,
      overrideAccess: true,
      select: { title: true, slug: true, gallery: true },
    }),
    payload.find({
      collection: 'reviews',
      where: { orderNumber: { equals: order.orderNumber } },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { product: true, rating: true },
    }),
    payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true }),
  ])
  const rated = new Map(
    reviews.map((r) => [typeof r.product === 'object' ? r.product.id : r.product, r.rating]),
  )
  const byId = new Map(products.map((p) => [p.id, p]))
  const items = ids
    .map((id) => byId.get(id))
    .filter((p): p is NonNullable<typeof p> => !!p)
    .map((p) => {
      const img = p.gallery?.find(
        (g) =>
          !(g as { video?: unknown }).video &&
          typeof g.image === 'object' &&
          (g.image as Media)?.url,
      )?.image as Media | undefined
      return {
        id: p.id,
        title: p.title,
        slug: p.slug ?? '',
        image: img?.url ?? null,
        rated: rated.get(p.id) ?? null,
      }
    })
  const reward = (cs.reviewAsk?.photoDiscountCode ?? '').trim().toUpperCase()
  let rewardPercent: string | null = null
  if (reward) {
    const { docs } = await payload.find({
      collection: 'discounts',
      where: { and: [{ code: { equals: reward } }, { active: { equals: true } }] },
      limit: 1,
      depth: 0,
      overrideAccess: true,
    })
    rewardPercent = docs[0] ? (docs[0].title ?? reward) : null
  }
  return {
    orderNumber: order.orderNumber!,
    name: (order.contact?.fullName ?? '').split(' ')[0] ?? '',
    items,
    reward: rewardPercent,
  }
}
