// The demo shop: gives its made-up owner a lived-in buyer's cabinet (/account), so a guest sees orders, bonuses, a
// subscription and an address instead of empty pages. Takes over the liveliest made-up buyer with an active
// subscription, plus the newest order that is on its way. Called by ./prepare, which works on data/demo only. Raw SQL
// (the history is written that way too) and the Payload Local API for the address.
import { sql } from '@payloadcms/db-sqlite'
import type { Payload, RequestContext } from 'payload'

import { drizzleOf } from '@/lib/db/sqlite.server'

import { DEMO_OWNER } from './owner.mjs'

export async function cabinet(payload: Payload, context: RequestContext, owner: number) {
  const db = drizzleOf(payload)
  const [buyer] = await db.all<{ id: number; phone: string }>(sql`
    SELECT s.customer_id AS id, s.contact_phone AS phone FROM subscriptions s
    WHERE s.status = 'active' AND s.customer_id IS NOT NULL
    ORDER BY (SELECT count(*) FROM orders o WHERE o.customer_id = s.customer_id) DESC, s.id LIMIT 1`)
  if (!buyer) return
  const [first = '', last = 'Коваленко'] = DEMO_OWNER.name.split(' ')
  const name = `${first} ${last}`
  await db.run(sql`
    UPDATE orders SET customer_id = ${owner}, customer_email = ${DEMO_OWNER.email},
      contact_full_name = ${name}, contact_phone = ${buyer.phone}
    WHERE customer_id = ${buyer.id} OR id = (
      SELECT id FROM orders WHERE status = 'shipped' AND customer_id IS NULL
      ORDER BY created_at DESC, id DESC LIMIT 1)`)
  await db.run(sql`
    UPDATE subscriptions SET customer_id = ${owner}, contact_email = ${DEMO_OWNER.email},
      contact_full_name = ${name}, contact_phone = ${buyer.phone}
    WHERE customer_id = ${buyer.id}`)
  await db.run(sql`UPDATE bonus_entries SET customer_id = ${owner} WHERE customer_id = ${buyer.id}`)
  await payload.create({
    collection: 'addresses',
    overrideAccess: true,
    context,
    data: {
      customer: owner,
      title: 'Дім',
      firstName: first,
      lastName: last,
      addressLine1: 'вул. Хрещатик, 1',
      city: 'Київ',
      postalCode: '01001',
      country: 'UA',
      phone: buyer.phone,
    } as never,
  })
}
