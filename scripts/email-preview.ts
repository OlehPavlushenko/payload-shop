// Letter preview: renders the shop's order letters (lib/emails.server — «прийнято», «відправлено», «скасовано», the
// managers' copy) for an order to data/emails/preview-<letter>.html, to open in a browser or shoot at phone width.
// Nothing is sent: payload.sendEmail is replaced by a writer before any letter is built (and OUTBOUND_OFF=1 is not
// needed — with it the letters are only logged, so it is switched off here). An order without an e-mail and a shop
// without managers' addresses get test ones in memory. Reads only; writes no data.
// Run: `pnpm email:preview [orderNumber]` (default: the latest order; another DB: DATABASE_URL=file:./data/smoke/smoke.db).
// Uses the Payload Local API.
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { managerNewOrder, orderCancelled, orderPlaced, orderShipped } from '@/lib/emails.server'
import type { Order } from '@/payload-types'

delete process.env.OUTBOUND_OFF
const payload = await getPayload({ config: configPromise })
const wanted = process.argv.find((a) => /^\d+$/.test(a))
const { docs } = await payload.find({
  collection: 'orders',
  where: wanted ? { orderNumber: { equals: wanted } } : {},
  sort: '-createdAt',
  limit: 1,
  depth: 1,
  overrideAccess: true,
})
const order = docs[0] as Order | undefined
if (!order) {
  console.log('Немає замовлення для перегляду')
  process.exit(1)
}
const dir = path.resolve('data/emails')
await mkdir(dir, { recursive: true })
let current = 'letter'
const written: string[] = []
// Never sends: every letter goes to a file instead
payload.sendEmail = (async (msg: { subject?: string; html?: string }) => {
  const file = path.join(dir, `preview-${current}.html`)
  await writeFile(file, msg.html ?? '')
  written.push(`${current}: «${msg.subject}» → ${file}`)
}) as typeof payload.sendEmail

// The letters need addresses: a test buyer address on an in-memory copy of the order (never sent), and a test
// managers' list when the shop has none yet (the setting itself is not changed)
const findGlobal = payload.findGlobal.bind(payload)
payload.findGlobal = (async (args: Parameters<typeof findGlobal>[0]) => {
  const g = (await findGlobal(args)) as unknown as Record<string, unknown>
  if (args.slug !== 'checkout-settings') return g
  const notify = (g.notify ?? {}) as { emails?: string | null }
  return { ...g, notify: { ...notify, emails: notify.emails || 'manager@example.test' } }
}) as typeof payload.findGlobal
const placed = { ...order, customerEmail: order.customerEmail || 'buyer@example.test' } as Order
// «Відправлено» needs a ТТН
const shipped = {
  ...placed,
  delivery: { ...order.delivery, waybill: order.delivery?.waybill || '20450000000000' },
} as Order
for (const [name, run] of [
  ['placed', () => orderPlaced(payload, placed)],
  ['shipped', () => orderShipped(payload, shipped)],
  ['cancelled', () => orderCancelled(payload, placed)],
  ['manager', () => managerNewOrder(payload, order)],
] as const) {
  current = name
  await run()
}
console.log(
  `Замовлення №${order.orderNumber}:\n${written.join('\n') || 'жодного листа (немає адреси?)'}`,
)
process.exit(0)
