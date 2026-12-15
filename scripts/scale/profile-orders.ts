// Scale test helper: the admin's period read of orders (lib/orders/periodOrders.server ordersSince) — its SQLite
// path against the Local API fallback: the same rows and fields, and how long each takes. Run:
// DATABASE_URL=file:./data/scale/shop.db PAYLOAD_PUSH=false payload run scripts/scale/profile-orders.ts
// (any database with orders). Uses the Payload Local API.
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { refundedSum } from '@/lib/checkout/refund.server'
import { ordersSince } from '@/lib/orders/periodOrders.server'

const payload = await getPayload({ config: configPromise })
const db = payload.db as unknown as { name: string }
const from = new Date(Date.now() - 60 * 86400_000).toISOString()

async function timed(label: string, sqlite: boolean, counted: boolean) {
  const name = db.name
  if (!sqlite) db.name = 'not-sqlite'
  const t = performance.now()
  const rows = await ordersSince(payload, from, { counted })
  db.name = name
  console.log(
    label.padEnd(36),
    String(Math.round(performance.now() - t)).padStart(6),
    'ms',
    rows.length,
    'orders',
  )
  return rows
}

let bad = 0
for (const counted of [false, true]) {
  const fast = await timed(`SQL${counted ? ', counted' : ''}`, true, counted)
  const slow = await timed(`Local API${counted ? ', counted' : ''}`, false, counted)
  const byId = new Map(slow.map((o) => [o.id, o]))
  if (fast.length !== slow.length) bad++
  for (const o of fast) {
    const s = byId.get(o.id)
    // Refunds compare by their sum: SQL returns one entry with the total, the Local API each refund
    const norm = (x: typeof o) => ({
      ...x,
      createdAt: new Date(x.createdAt).toISOString(),
      refunds: refundedSum(x),
    })
    const a = JSON.stringify(norm(o))
    const b = JSON.stringify(s && norm(s))
    if (a !== b) {
      if (bad++ < 3) console.log('differs:\n ', a.slice(0, 400), '\n ', b?.slice(0, 400))
    }
  }
}
console.log(bad ? `✗ ${bad} differences` : '✓ the SQL path returns exactly what the Local API does')
process.exit(bad ? 1 : 0)
