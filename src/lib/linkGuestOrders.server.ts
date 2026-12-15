// Guest orders into a buyer's cabinet, by a verified e-mail only: orders placed without logging in (customer empty)
// whose customerEmail equals the user's e-mail get the user as the customer. Called after the buyer confirms the
// e-mail (/verify-email) — an unverified address could belong to someone else. Server only; Payload Local API.
import type { Payload } from 'payload'

export async function linkGuestOrders(
  payload: Payload,
  user: { id: number; email?: string | null },
) {
  const email = user.email?.trim().toLowerCase()
  if (!email) return 0
  const { docs } = await payload.find({
    collection: 'orders',
    where: { and: [{ customer: { exists: false } }, { customerEmail: { like: email } }] },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { customerEmail: true },
  })
  let linked = 0
  for (const o of docs) {
    // «like» is a contains match: keep only the exact address
    if (o.customerEmail?.trim().toLowerCase() !== email) continue
    await payload.update({
      collection: 'orders',
      id: o.id,
      data: { customer: user.id },
      overrideAccess: true,
      context: { buyerTelegramSkip: true },
    })
    linked++
  }
  return linked
}

/** The verified buyer with this e-mail (for an order placed without logging in), or null. */
export async function verifiedBuyerByEmail(payload: Payload, email?: string | null) {
  const e = email?.trim().toLowerCase()
  if (!e) return null
  const { docs } = await payload.find({
    collection: 'users',
    where: { and: [{ email: { equals: e } }, { _verified: { equals: true } }] },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    select: { email: true },
  })
  return docs[0] ?? null
}
