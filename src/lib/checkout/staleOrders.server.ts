// Orders waiting for a card payment that never came: after STALE_DAYS they are cancelled (reason «Оплата не
// пройшла») and their goods go back to stock — otherwise an abandoned or declined card order (or a cash order whose
// card prepayment never came) would hold the stock forever. Bank transfers are left to the managers (an invoice may
// be paid late). A late Approved for such an order is not lost: settle.server alerts the managers to return it.
// Run nightly with the data retention (lib/retention.server pruneOldData). Uses the Payload Local API, stock.server.
import type { Payload } from 'payload'

import { returnStock } from '@/lib/stock.server'
import { SOURCES } from '@/lib/orders/orderHistory.server'

import type { OrderLine } from './placeOrder.server'

export const STALE_DAYS = 3

export async function cancelStaleOrders(payload: Payload): Promise<number> {
  const before = new Date(Date.now() - STALE_DAYS * 86_400_000).toISOString()
  const { docs } = await payload.find({
    collection: 'orders',
    where: {
      and: [
        { status: { in: ['processing', 'confirmed'] } },
        { createdAt: { less_than: before } },
        { paymentStatus: { in: ['pending', 'failed'] } },
        {
          or: [
            { 'payment.type': { equals: 'card' } },
            // cash on delivery still waiting for its card prepayment
            {
              and: [
                { 'payment.type': { equals: 'cod' } },
                { 'payment.prepay': { greater_than: 0 } },
              ],
            },
          ],
        },
      ],
    },
    limit: 100,
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  let n = 0
  for (const o of docs) {
    // A waybill means a manager took it on by hand: left to them
    if (o.delivery?.waybill || (o.payment?.prepaid ?? 0) > 0) continue
    await payload.update({
      collection: 'orders',
      id: o.id,
      overrideAccess: true,
      depth: 0,
      context: { changeSource: SOURCES.stale },
      data: {
        status: 'cancelled',
        cancelReason: 'declined',
        managerNote: [
          o.managerNote,
          `Скасовано автоматично: оплату карткою не отримано за ${STALE_DAYS} дні.`,
        ]
          .filter(Boolean)
          .join('\n'),
      },
    })
    await returnStock(
      payload,
      ((o.lines ?? []) as OrderLine[]).map((l) => ({
        collection: l.variant ? 'variants' : 'products',
        id: (l.variant ?? l.product) as number,
        qty: l.quantity,
      })),
      `Скасування №${o.orderNumber} (не оплачено)`,
    )
    n++
  }
  return n
}
