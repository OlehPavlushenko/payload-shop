// Discount codes on the server: finds a code that works now (active, within its dates, under its usage limit)
// (the per-buyer «once per customer» check is in the discount engine). Shared by
// POST /api/discounts/validate (collections/Discounts) and the checkout (lib/checkout/placeOrder). Uses the
// Payload Local API and lib/discount.
import type { Payload } from 'payload'

import type { Discount } from '@/payload-types'
import { normalizeCode } from './discount'

/** The discount document for a code if it can be used now, else null. */
export async function findActiveDiscount(payload: Payload, input: string): Promise<Discount | null> {
  const code = normalizeCode(input)
  if (!code || code.length > 40) return null
  const { docs } = await payload.find({
    collection: 'discounts',
    where: { code: { equals: code } },
    limit: 1,
    overrideAccess: true,
    depth: 0,
  })
  const d = docs[0]
  const now = Date.now()
  if (
    !d ||
    !d.active ||
    (d.startsAt && Date.parse(d.startsAt) > now) ||
    (d.endsAt && Date.parse(d.endsAt) < now) ||
    (d.usageLimit && (d.timesUsed ?? 0) >= d.usageLimit)
  ) {
    return null
  }
  return d
}

export const ruleOf = (d: Discount) => ({
  code: d.code,
  title: d.title,
  type: d.type,
  percent: d.percent,
  amount: d.amount,
  minSubtotal: d.minSubtotal,
})
