// Smoke tests' globalTeardown: proves the run stayed inside its sandbox. 1) The dev DB (payload-shop.db, opened
// read-only) has as many orders and users as before the run (tests/smoke/server.mjs wrote data/smoke/dev-orders.json) —
// otherwise the run fails. 2) Prints what the test server blocked: the «[OUTBOUND_OFF] blocked: …» lines of
// data/smoke/server.log (Telegram, e-mails, SendPulse, Checkbox — lib/notify.server outboundOff).
// The DB copy stays in data/smoke until the next run overwrites it (the server still holds it open here).
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export default async function teardown() {
  const root = path.resolve(import.meta.dirname, '../..')
  const dir = path.join(root, 'data/smoke')
  const before = JSON.parse(readFileSync(path.join(dir, 'dev-orders.json'), 'utf8')) as {
    orders: number
    users: number
  }
  const db = new DatabaseSync(path.join(root, 'payload-shop.db'), { readOnly: true })
  const count = (table: string) =>
    (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n
  const after = { orders: count('orders'), users: count('users') }
  db.close()
  console.log(
    `[smoke] dev DB: orders ${before.orders} → ${after.orders}, users ${before.users} → ${after.users}`,
  )
  if (after.orders !== before.orders || after.users !== before.users)
    throw new Error('The dev DB changed during the smoke run')

  const log = path.join(dir, 'server.log')
  if (existsSync(log)) {
    const blocked = readFileSync(log, 'utf8')
      .split(/\r?\n/)
      .filter((l) => l.includes('[OUTBOUND_OFF] blocked:'))
      .map((l) => l.slice(l.indexOf('blocked:') + 9).trim())
    const kinds = new Map<string, number>()
    for (const b of blocked) kinds.set(b, (kinds.get(b) ?? 0) + 1)
    console.log(
      `[smoke] outside calls blocked by OUTBOUND_OFF: ${blocked.length}` +
        (kinds.size ? ` (${[...kinds].map(([k, n]) => `${k} ×${n}`).join('; ')})` : ''),
    )
  }
}
