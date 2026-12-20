// The subscriptions an order started or belongs to, as plain SubInfo for lib/orders/composition (the «Підписка»
// group: how often, its state, the next delivery, the link to manage it). Found by subscriptions.originOrder (the
// order that started it) and orders.subscription.ref (a renewal). Uses the Payload Local API, lib/subscriptionKit.server subPath.
import type { Payload, Where } from 'payload'

import type { SubInfo } from '@/lib/orders/composition'
import type { SubStatus } from '@/lib/subscriptions'
import { subPath } from '@/lib/subscriptionKit.server'
import type { Order } from '@/payload-types'

const idOf = (v: unknown) =>
  v && typeof v === 'object' ? (v as { id: number }).id : ((v as number | null | undefined) ?? null)

export async function orderSubs(
  payload: Payload,
  order: Pick<Order, 'orderNumber' | 'subscription'>,
): Promise<SubInfo[]> {
  const ref = order.subscription?.ref
  const or: Where[] = [
    ...(order.orderNumber ? [{ originOrder: { equals: order.orderNumber } }] : []),
    ...(ref ? [{ id: { equals: ref } }] : []),
  ]
  if (!or.length) return []
  try {
    const { docs } = await payload.find({
      collection: 'subscriptions',
      where: { or },
      depth: 0,
      limit: 10,
      pagination: false,
      overrideAccess: true,
    })
    return docs.map((s) => ({
      id: s.id,
      days: s.days ?? 30,
      status: (s.status ?? 'active') as SubStatus,
      href: subPath(s.id),
      next:
        s.status === 'active'
          ? (s.nextDate ?? null)
          : s.status === 'paused'
            ? (s.pausedUntil ?? null)
            : null,
      seq: ref === s.id ? (order.subscription?.seq ?? undefined) : 1,
      items: (s.lines ?? []).map((l) => ({
        product: idOf(l.product) as number,
        variant: idOf(l.variant),
      })),
    }))
  } catch {
    return []
  }
}
