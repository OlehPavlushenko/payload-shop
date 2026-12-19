// Creating an order: the checkout form cut to known fields and sizes (cleanForm), the next order number (from 1001)
// with a retry on a clash with a parallel order (createWithNumber), and each discount's use counted once the order
// exists (countUses). Uses the Payload Local API, lib/checkout/options, lib/phone.
import type { Payload, RequiredDataFromCollectionSlug } from 'payload'

import { formatPhone } from '@/lib/phone'
import { CARRIERS, methodFor, PAYMENTS, type CheckoutForm } from './options'

const str = (v: unknown, max = 200) =>
  String(v ?? '')
    .trim()
    .slice(0, max)

/** The form as sent, cut to known fields and sizes. */
export function cleanForm(raw: Partial<CheckoutForm> | undefined): CheckoutForm {
  const r = raw ?? {}
  const carrier = (r.carrier && r.carrier in CARRIERS ? r.carrier : 'np') as CheckoutForm['carrier']
  return {
    fullName: str(r.fullName, 120).replace(/\s+/g, ' '),
    email: str(r.email, 160).toLowerCase(),
    phone: formatPhone(str(r.phone, 40)),
    dontCall: !!r.dontCall,
    subscribe: !!r.subscribe,
    carrier,
    method: methodFor(carrier, (r.method ?? 'warehouse') as CheckoutForm['method']),
    city: str(r.city, 160),
    cityRef: str(r.cityRef, 64),
    point: str(r.point, 240),
    pointRef: str(r.pointRef, 64),
    zip: str(r.zip, 5),
    street: str(r.street, 160),
    house: str(r.house, 20),
    apartment: str(r.apartment, 20),
    payment: (r.payment && r.payment in PAYMENTS ? r.payment : 'card') as CheckoutForm['payment'],
    comment: str(r.comment, 1000),
  }
}

export async function nextNumber(payload: Payload) {
  const { docs } = await payload.find({
    collection: 'orders',
    sort: '-orderNumber',
    limit: 1,
    depth: 0,
    overrideAccess: true,
    select: { orderNumber: true },
  })
  return Math.max(1000, docs[0]?.orderNumber ?? 1000) + 1
}

/** Creates an order under the next free number; on a clash with a parallel order the next one (5 tries).
 * null when every try clashed; other errors are thrown. */
export async function createWithNumber(
  payload: Payload,
  data: (orderNumber: number) => RequiredDataFromCollectionSlug<'orders'>,
) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const orderNumber = (await nextNumber(payload)) + attempt
    try {
      return await payload.create({
        collection: 'orders',
        overrideAccess: true,
        data: data(orderNumber),
      })
    } catch (e) {
      if (!/unique|orderNumber|order_number/i.test(String((e as Error).message))) throw e
    }
  }
  return null
}

/** After the order exists: a generated one-off code gets its use and the order, each discount that applied one use. */
export async function countUses(
  payload: Payload,
  priced: { uniqueCode?: number | null; used: number[] },
  orderNumber: number,
) {
  // A generated one-off code: its use and the order
  if (priced.uniqueCode) {
    const c = await payload
      .findByID({
        collection: 'discount-codes',
        id: priced.uniqueCode,
        depth: 0,
        overrideAccess: true,
      })
      .catch(() => null)
    if (c)
      await payload
        .update({
          collection: 'discount-codes',
          id: c.id,
          data: {
            timesUsed: (c.timesUsed ?? 0) + 1,
            lastOrder: orderNumber,
            usedAt: new Date().toISOString(),
          },
          overrideAccess: true,
        })
        .catch((e) => payload.logger.error(`discount code use ${c.code}: ${(e as Error).message}`))
  }
  // Each discount document that applied counts one use
  for (const id of priced.used) {
    const d = await payload
      .findByID({ collection: 'discounts', id, depth: 0, overrideAccess: true })
      .catch(() => null)
    if (d)
      await payload
        .update({
          collection: 'discounts',
          id,
          data: { timesUsed: (d.timesUsed ?? 0) + 1 },
          overrideAccess: true,
        })
        .catch((e) => payload.logger.error(`discount use ${d.code}: ${(e as Error).message}`))
  }
}
