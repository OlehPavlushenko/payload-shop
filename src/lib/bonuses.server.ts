// Bonuses on the server (1 бонус = 1 ₴; sums in kopecks): a buyer's balance (the sum of their active ledger entries,
// collection BonusEntries), the entries an order makes (spent now, earned pending), and what happens to them as the
// order moves: «Отримане» makes the earned ones usable, a cancellation voids both (the spent ones come back).
// Uses the Payload Local API and lib/bonuses.
import type { Payload } from 'payload'

export async function bonusBalance(payload: Payload, customer: number) {
  const { docs } = await payload.find({
    collection: 'bonus-entries',
    where: { and: [{ customer: { equals: customer } }, { status: { equals: 'active' } }] },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { amount: true },
  })
  return Math.max(
    0,
    docs.reduce((s, e) => s + (e.amount ?? 0), 0),
  )
}

/** The order's ledger entries: spent (active at once) and earned (pending until «Отримане»). */
export async function recordOrderBonuses(
  payload: Payload,
  customer: number,
  orderNumber: number,
  spent: number,
  earned: number,
) {
  if (spent > 0) {
    await payload.create({
      collection: 'bonus-entries',
      overrideAccess: true,
      data: {
        customer,
        orderNumber,
        kind: 'spent',
        amount: -spent,
        status: 'active',
        note: `Оплата замовлення №${orderNumber}`,
      },
    })
  }
  if (earned > 0) {
    await payload.create({
      collection: 'bonus-entries',
      overrideAccess: true,
      data: {
        customer,
        orderNumber,
        kind: 'earned',
        amount: earned,
        status: 'pending',
        note: `За замовлення №${orderNumber}`,
      },
    })
  }
}

/** «Отримане»: the order's earned bonuses become usable. */
export async function activateOrderBonuses(payload: Payload, orderNumber: number) {
  await payload.update({
    collection: 'bonus-entries',
    where: {
      and: [
        { orderNumber: { equals: orderNumber } },
        { kind: { equals: 'earned' } },
        { status: { equals: 'pending' } },
      ],
    },
    data: { status: 'active' },
    overrideAccess: true,
  })
}

/** A cancelled order: spent bonuses come back, earned ones (pending or already active) are voided. */
export async function voidOrderBonuses(payload: Payload, orderNumber: number) {
  await payload.update({
    collection: 'bonus-entries',
    where: {
      and: [
        { orderNumber: { equals: orderNumber } },
        { kind: { in: ['spent', 'earned'] } },
        { status: { not_equals: 'void' } },
      ],
    },
    data: { status: 'void' },
    overrideAccess: true,
  })
}
