// A personal one-off promo code made from a shop discount (server only): «REPEAT» → «REPEAT-7KQ2MX», usable once,
// the discount's own rules apply (lib/discounts engine reads discount-codes). Used by «Курс закінчується»
// (lib/reorder.server) and the photo-review reward (lib/reviewAsk.server). Payload Local API.
import { randomInt } from 'node:crypto'
import type { Payload } from 'payload'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

/** A new code under the active discount with this code, or null (no such discount, or it is off). */
export async function issueOneOffCode(payload: Payload, discountCode: string) {
  const code = discountCode.trim().toUpperCase()
  if (!code) return null
  const { docs } = await payload.find({
    collection: 'discounts',
    where: { and: [{ code: { equals: code } }, { active: { equals: true } }] },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const d = docs[0]
  if (!d) return null
  for (let i = 0; i < 10; i++) {
    let c = `${code}-`
    for (let k = 0; k < 6; k++) c += ALPHABET[randomInt(ALPHABET.length)]
    const { totalDocs } = await payload.count({
      collection: 'discount-codes',
      where: { code: { equals: c } },
      overrideAccess: true,
    })
    if (totalDocs) continue
    await payload.create({
      collection: 'discount-codes',
      overrideAccess: true,
      data: { code: c, discount: d.id, usageLimit: 1, timesUsed: 0 },
    })
    return c
  }
  return null
}
