// What an order's changes mean for money kept outside it (orders afterChange, collections/Orders/checkoutFields):
// - paid (paymentStatus becomes «paid») and the order is a certificate purchase → the certificate is issued and
//   e-mailed (lib/giftCards.server);
// - «Отримане» → the order's earned bonuses become usable (lib/bonuses.server);
// - cancelled / refunded → spent bonuses come back, earned ones are voided, the certificate money used comes back,
//   and an unused certificate bought by this order is blocked.
// Skipped for the hook's own writes (context.moneySkip). Never throws at the caller.
import type { CollectionAfterChangeHook, Payload } from 'payload'

import type { Order } from '@/payload-types'

import { activateOrderBonuses, voidOrderBonuses } from './bonuses.server'
import { issueGiftCards, returnGiftCard } from './giftCards.server'

/** A certificate bought by this order and not used yet is blocked (order cancelled or fully refunded — the refund
 * runs with moneySkip, so lib/checkout/refund.server calls this itself). */
export async function blockBoughtCard(payload: Payload, doc: Order) {
  if (!doc.gift?.codes) return
  const { docs } = await payload.find({
    collection: 'gift-cards',
    where: { code: { equals: doc.gift.codes } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const card = docs[0]
  if (card && !(card.uses ?? []).some((u) => !u.returned)) {
    await payload.update({
      collection: 'gift-cards',
      id: card.id,
      overrideAccess: true,
      data: { status: 'blocked' },
    })
  }
}

export const orderMoneyHook: CollectionAfterChangeHook<Order> = async ({
  doc,
  previousDoc,
  operation,
  req,
}) => {
  if (req.context.moneySkip || operation !== 'update' || !doc.orderNumber) return doc
  const payload = req.payload
  try {
    const paidNow = doc.paymentStatus === 'paid' && previousDoc?.paymentStatus !== 'paid'
    if (paidNow && doc.gift?.recipientEmail && !doc.gift.codes && doc.status !== 'cancelled')
      await issueGiftCards(payload, doc)

    if (doc.status === 'completed' && previousDoc?.status !== 'completed')
      await activateOrderBonuses(payload, doc.orderNumber)

    const gone = (s?: string | null) => s === 'cancelled' || s === 'refunded'
    if (gone(doc.status) && !gone(previousDoc?.status)) {
      await voidOrderBonuses(payload, doc.orderNumber)
      await returnGiftCard(payload, doc)
      await blockBoughtCard(payload, doc)
    }
  } catch (e) {
    payload.logger.error(`order money №${doc.orderNumber}: ${(e as Error).message}`)
  }
  return doc
}
