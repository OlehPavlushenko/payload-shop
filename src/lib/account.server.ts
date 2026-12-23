// The buyer's account on the server: the signed-in user (Payload auth from the request headers) and their orders —
// orders placed as a guest with the same email are attached to the account the first time it's opened, so a
// buyer who registers later sees all their purchases. Safe because an account logs in only after confirming its
// e-mail (Users auth.verify). Uses the Payload Local API and next/headers.
import configPromise from '@payload-config'
import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'

import { guestMode } from './guest'

export async function accountOrders(limit = 0) {
  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await getHeaders() })
  if (!user || user.collection !== 'users') return { payload, user: null, orders: [] }

  // Guest orders with this email → this account (the read-only demo refuses any write, and the page would fail)
  if (user.email && !guestMode()) {
    await payload.update({
      collection: 'orders',
      where: {
        and: [
          { customerEmail: { equals: user.email.toLowerCase() } },
          { customer: { exists: false } },
        ],
      },
      data: { customer: user.id },
      overrideAccess: true,
    })
  }
  const { docs } = await payload.find({
    collection: 'orders',
    where: { customer: { equals: user.id } },
    sort: '-createdAt',
    depth: 0,
    pagination: false,
    ...(limit ? { limit } : {}),
    overrideAccess: true,
  })
  return { payload, user, orders: limit ? docs.slice(0, limit) : docs }
}
