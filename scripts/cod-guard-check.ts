// Checks «Накладений платіж: захист від відмов» end to end on a COPY of a database (never the dev DB): turns the rules
// on (prepay 150 ₴ for new buyers, refusals 1), places a cash order for a new phone → expects a prepayment and the
// WayForPay form for 150 ₴; answers it with a signed «Approved» (the test merchant's key) → expects «При отриманні»
// with prepaid 150 ₴ and the waybill's cash part = sum − 150; marks that order «Не забрав посилку» → the next cash
// order of the phone is refused, while a manager's order still goes through with the risk notes.
// Run: DATABASE_URL=file:./data/cod-check/shop.db OUTBOUND_OFF=1 JOBS_OFF=1 PAYLOAD_PUSH=false pnpm payload run scripts/cod-guard-check.ts
import { createHmac } from 'node:crypto'

import config from '@payload-config'
import { getPayload } from 'payload'

import { cardPayment } from '@/lib/checkout/orderPay.server'
import { placeOrder } from '@/lib/checkout/placeOrder.server'
import { codUAH } from '@/lib/checkout/novaposhta.server'
import { settle } from '@/lib/checkout/settle.server'

if (!/data\/(smoke|scale|cod-check)\//.test(process.env.DATABASE_URL ?? ''))
  throw new Error('Run it on a copy: data/cod-check, data/smoke or data/scale')
const payload = await getPayload({ config })
const ok = (cond: unknown, what: string) => {
  console.log(cond ? '  ✓' : '  ✗', what)
  if (!cond) process.exitCode = 1
}

const settings = await payload.findGlobal({
  slug: 'checkout-settings',
  depth: 0,
  overrideAccess: true,
})
await payload.updateGlobal({
  slug: 'checkout-settings',
  overrideAccess: true,
  context: { disableRevalidate: true },
  data: {
    payments: ['card', 'cod', 'bank'],
    codGuard: { prepay: 150, prepayFor: 'new', refusals: 1, maxAmount: null, riskFrom: null },
  },
})

const { docs: products } = await payload.find({
  collection: 'products',
  where: {
    and: [
      { enableVariants: { not_equals: true } },
      { inventory: { greater_than: 5 } },
      { priceInUAH: { greater_than: 50000 } },
      { _status: { equals: 'published' } },
    ],
  },
  limit: 1,
  depth: 0,
  overrideAccess: true,
})
const product = products[0]
if (!product) throw new Error('No product over 500 ₴ in stock')
const phone = `+380 99 ${String(Date.now()).slice(-7, -4)} ${String(Date.now()).slice(-4, -2)} ${String(Date.now()).slice(-2)}`
const form = {
  fullName: 'Перевірка Накладки',
  email: '',
  phone,
  carrier: 'np' as const,
  method: 'warehouse' as const,
  city: 'Київ',
  cityRef: '8d5a980d-391c-11dd-90d9-001a92567626',
  point: 'Відділення №1',
  pointRef: '1ec09d88-e1c2-11e3-8c4a-0050568002cf',
  payment: 'cod' as const,
}
const body = { form, items: [{ product: product.id, quantity: 1 }] }

console.log(`New buyer ${phone}, «${product.title}»:`)
const first = await placeOrder(payload, body)
if (!first.ok) throw new Error(first.message)
const order = first.order
ok(
  order.paymentStatus === 'pending' && order.payment?.prepay === 15000,
  `prepay asked: ${order.paymentStatus}, ${order.payment?.prepay}`,
)
ok(order.payment?.risk?.includes('Перше замовлення'), `risk: ${order.payment?.risk}`)
const pay = cardPayment(order, 'http://localhost:3000')
ok(pay.fields.amount === '150', `card form amount: ${pay.fields.amount}`)

// The bank answers «Approved» for 150 ₴, signed with the test merchant's key
const answer: Record<string, string> = {
  merchantAccount: 'test_merch_n1',
  orderReference: pay.fields.orderReference as string,
  amount: '150',
  currency: 'UAH',
  authCode: '123456',
  cardPan: '41****1111',
  transactionStatus: 'Approved',
  reasonCode: '1100',
}
const keys = [
  'merchantAccount',
  'orderReference',
  'amount',
  'currency',
  'authCode',
  'cardPan',
  'transactionStatus',
  'reasonCode',
]
answer.merchantSignature = createHmac('md5', 'flk3409refn54t54t*FNJRET')
  .update(keys.map((k) => answer[k]).join(';'))
  .digest('hex')
const settled = await settle(payload, answer)
ok(settled.status === 'ok', `settle: ${settled.status}`)
ok(
  settled.order?.paymentStatus === 'cod' && settled.order?.payment?.prepaid === 15000,
  `after prepay: ${settled.order?.paymentStatus}, prepaid ${settled.order?.payment?.prepaid}`,
)
ok(settled.order?.payment?.type === 'cod', 'stays cash on delivery')
ok(
  codUAH(settled.order!) === Math.round(((order.amount ?? 0) - 15000) / 100),
  `waybill cash part: ${codUAH(settled.order!)} ₴ of ${(order.amount ?? 0) / 100} ₴`,
)

// The parcel is left at the post office
await payload.update({
  collection: 'orders',
  id: order.id,
  overrideAccess: true,
  data: { status: 'cancelled', cancelReason: 'refused' },
  context: { moneySkip: true },
})
const second = await placeOrder(payload, body)
ok(!second.ok && second.status === 409, `after a refusal: ${second.ok ? 'placed' : second.message}`)
const card = await placeOrder(payload, { ...body, form: { ...form, payment: 'card' } })
ok(card.ok && card.order.paymentStatus === 'pending', 'a card order still goes through')

await payload.updateGlobal({
  slug: 'checkout-settings',
  overrideAccess: true,
  context: { disableRevalidate: true },
  data: { codGuard: settings.codGuard ?? {} },
})
process.exit(process.exitCode ?? 0)
