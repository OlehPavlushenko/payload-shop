// Checks «Курс закінчується» end to end on a COPY of a database (never the dev DB): makes sure the REPEAT discount
// exists, turns reminders on (e-mail only, code REPEAT), places a cash order of a product with «Вистачає на N днів»,
// marks it received and runs the daily job «N days later» → expects one reminder with a one-off code; the link's
// data refills the cart and the form; the code prices a new order; a second run sends nothing; a later order of the
// same product marks the reminder as «reordered».
// Run: DATABASE_URL=file:./data/reorder-check/shop.db OUTBOUND_OFF=1 JOBS_OFF=1 PAYLOAD_PUSH=false pnpm payload run scripts/reorder-check.ts
import config from '@payload-config'
import { getPayload } from 'payload'

import { placeOrder } from '@/lib/checkout/placeOrder.server'
import { reorderDaily, reorderLink, reorderPayload } from '@/lib/reorder.server'
import { supplyDays } from '@/lib/subscriptions'

if (!/data\/(smoke|scale|reorder-check)\//.test(process.env.DATABASE_URL ?? ''))
  throw new Error('Run it on a copy: data/reorder-check, data/smoke or data/scale')
const payload = await getPayload({ config })
const ok = (cond: unknown, what: string) => {
  console.log(cond ? '  ✓' : '  ✗', what)
  if (!cond) process.exitCode = 1
}
const ctx = { disableRevalidate: true }

const { docs: rep } = await payload.find({
  collection: 'discounts',
  where: { code: { equals: 'REPEAT' } },
  limit: 1,
  overrideAccess: true,
})
if (!rep[0]) {
  await payload.create({
    collection: 'discounts',
    overrideAccess: true,
    context: ctx,
    data: {
      code: 'REPEAT',
      title: 'Знижка на повторне замовлення',
      trigger: 'code',
      appliesTo: 'order',
      type: 'percentage',
      percent: 5,
      active: true,
    } as never,
  })
}
await payload.updateGlobal({
  slug: 'checkout-settings',
  overrideAccess: true,
  context: ctx,
  data: {
    reorder: { enabled: true, leadDays: 5, discountCode: 'REPEAT', channels: ['email'] },
    codGuard: { prepay: null, maxAmount: null, refusals: null },
  },
})

const { docs: candidates } = await payload.find({
  collection: 'products',
  where: {
    and: [
      { enableVariants: { not_equals: true } },
      { inventory: { greater_than: 5 } },
      { _status: { equals: 'published' } },
      { 'landing.supply': { like: 'днів' } },
    ],
  },
  limit: 1,
  depth: 0,
  overrideAccess: true,
})
const product = candidates[0]
if (!product) throw new Error('No product with «Вистачає на … днів» in stock')
const days = supplyDays(product.landing?.supply)!
const n = Date.now()
const form = {
  fullName: 'Олена Повторна',
  email: `reorder-${n}@example.com`,
  phone: `+380 98 ${String(n).slice(-7, -4)} ${String(n).slice(-4, -2)} ${String(n).slice(-2)}`,
  carrier: 'np' as const,
  method: 'warehouse' as const,
  city: 'Київ',
  cityRef: '8d5a980d-391c-11dd-90d9-001a92567626',
  point: 'Відділення №1',
  pointRef: '1ec09d88-e1c2-11e3-8c4a-0050568002cf',
  payment: 'cod' as const,
}
console.log(`«${product.title}», ${days} днів:`)
const placed = await placeOrder(payload, { form, items: [{ product: product.id, quantity: 1 }] })
if (!placed.ok) throw new Error(placed.message)
const order = await payload.update({
  collection: 'orders',
  id: placed.order.id,
  overrideAccess: true,
  context: { ...ctx, moneySkip: true, buyerTelegramSkip: true },
  data: { status: 'completed' },
})

const later = (d: number) => new Date(Date.parse(order.createdAt) + d * 86_400_000)
const early = await reorderDaily(payload, later(2 + days - 8))
ok(early.sent === 0, `too early: ${JSON.stringify(early)}`)
const run = await reorderDaily(payload, later(2 + days - 4))
ok(run.sent >= 1, `due: ${JSON.stringify(run)}`)
const after = await payload.findByID({ collection: 'orders', id: order.id, overrideAccess: true })
ok(
  after.reorder?.via === 'email' && /^REPEAT-[A-Z0-9]{6}$/.test(after.reorder?.code ?? ''),
  `marked: ${after.reorder?.via}, ${after.reorder?.code}`,
)
const again = await reorderDaily(payload, later(2 + days - 3))
ok(
  !(
    await payload.findByID({ collection: 'orders', id: order.id, overrideAccess: true })
  ).reorder?.sentAt?.startsWith(
    later(2 + days - 3)
      .toISOString()
      .slice(0, 10),
  ),
  `second run leaves it: ${JSON.stringify(again)}`,
)

const link = reorderLink(order.orderNumber!, 'email')
const ref = new URL(link).searchParams.get('reorder')!
const data = await reorderPayload(payload, ref)
ok(
  data?.items.length === 1 && data.items[0].product === product.id,
  `link refills the cart: ${JSON.stringify(data?.items)}`,
)
ok(
  data?.form.phone === form.phone && data?.form.pointRef === form.pointRef,
  'and the delivery form',
)
ok(data?.code === after.reorder?.code, 'and the code')
ok(
  (await reorderPayload(
    payload,
    ref.replace(/.$/, (c) => (c === '0' ? '1' : '0')),
  )) === null,
  'a forged link gives nothing',
)

const repeat = await placeOrder(payload, {
  form,
  items: [{ product: product.id, quantity: 1 }],
  code: after.reorder?.code,
})
ok(
  repeat.ok &&
    repeat.order.totals?.discountCode === after.reorder?.code &&
    (repeat.order.totals?.discount ?? 0) > 0,
  `the code works: −${repeat.ok ? (repeat.order.totals?.discount ?? 0) / 100 : '?'} ₴`,
)

// An order placed before the reminder, then bought again: «reordered»
const second = await placeOrder(payload, {
  form: { ...form, phone: '+380 97 000 11 22', email: `reorder2-${n}@example.com` },
  items: [{ product: product.id, quantity: 1 }],
})
if (second.ok) {
  await payload.update({
    collection: 'orders',
    id: second.order.id,
    overrideAccess: true,
    context: { ...ctx, moneySkip: true, buyerTelegramSkip: true },
    data: { status: 'completed' },
  })
  await placeOrder(payload, {
    form: { ...form, phone: '+380 97 000 11 22', email: `reorder2-${n}@example.com` },
    items: [{ product: product.id, quantity: 1 }],
  })
  await reorderDaily(
    payload,
    new Date(Date.parse(second.order.createdAt) + (2 + days - 4) * 86_400_000),
  )
  const s2 = await payload.findByID({
    collection: 'orders',
    id: second.order.id,
    overrideAccess: true,
  })
  ok(s2.reorder?.via === 'reordered', `bought again → ${s2.reorder?.via}`)
}
process.exit(process.exitCode ?? 0)
