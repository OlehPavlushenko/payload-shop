// Checks «Відгук після отримання» end to end on a COPY of a database (never the dev DB): makes sure the PHOTO discount
// exists, turns the asks on (e-mail only, 12 days, photo reward PHOTO), places a cash order of two products, marks it
// received (the hook dates it) and runs the daily job: nothing at +5 days, one ask at +13; the signed page lists both
// products, a forged link opens nothing; a review from the link is verified with the order's number and e-mail, a
// second one for the same product and one for a product not in the order are refused; approving it with a photo
// issues ONE PHOTO-XXXXXX code; an old received order is marked «late».
// Run: DATABASE_URL=file:./data/review-ask-check/shop.db OUTBOUND_OFF=1 JOBS_OFF=1 PAYLOAD_PUSH=false pnpm payload run scripts/review-ask-check.ts
import config from '@payload-config'
import { getPayload } from 'payload'
import sharp from 'sharp'

import { placeOrder } from '@/lib/checkout/placeOrder.server'
import {
  reviewAskDaily,
  reviewLink,
  reviewPagePayload,
  rewardPhotoReview,
} from '@/lib/reviewAsk.server'
import { submitReview } from '@/lib/reviews.server'

if (!/data\/(smoke|scale|review-ask-check)\//.test(process.env.DATABASE_URL ?? ''))
  throw new Error('Run it on a copy: data/review-ask-check, data/smoke or data/scale')
const payload = await getPayload({ config })
const ok = (cond: unknown, what: string) => {
  console.log(cond ? '  ✓' : '  ✗', what)
  if (!cond) process.exitCode = 1
}
const ctx = { disableRevalidate: true }
const DAY = 86_400_000

const { docs: ph } = await payload.find({
  collection: 'discounts',
  where: { code: { equals: 'PHOTO' } },
  limit: 1,
  overrideAccess: true,
})
if (!ph[0]) {
  await payload.create({
    collection: 'discounts',
    overrideAccess: true,
    context: ctx,
    data: {
      code: 'PHOTO',
      title: '−10% за відгук із фото',
      trigger: 'code',
      appliesTo: 'order',
      type: 'percentage',
      percent: 10,
      active: true,
    } as never,
  })
}
await payload.updateGlobal({
  slug: 'checkout-settings',
  overrideAccess: true,
  context: ctx,
  data: {
    reviewAsk: { enabled: true, afterDays: 12, photoDiscountCode: 'PHOTO', channels: ['email'] },
    reorder: { enabled: false },
    codGuard: { prepay: null, maxAmount: null, refusals: null },
  },
})

const { docs: products } = await payload.find({
  collection: 'products',
  where: {
    and: [
      { enableVariants: { not_equals: true } },
      { inventory: { greater_than: 5 } },
      { _status: { equals: 'published' } },
    ],
  },
  limit: 3,
  depth: 0,
  overrideAccess: true,
})
if (products.length < 3) throw new Error('Need 3 products in stock')
const [a, b, other] = products
const n = Date.now()
const form = {
  fullName: 'Ірина Відгукова',
  email: `review-${n}@example.com`,
  phone: `+380 97 ${String(n).slice(-7, -4)} ${String(n).slice(-4, -2)} ${String(n).slice(-2)}`,
  carrier: 'np' as const,
  method: 'warehouse' as const,
  city: 'Київ',
  cityRef: '8d5a980d-391c-11dd-90d9-001a92567626',
  point: 'Відділення №1',
  pointRef: '1ec09d88-e1c2-11e3-8c4a-0050568002cf',
  payment: 'cod' as const,
}
const placed = await placeOrder(payload, {
  form,
  items: [
    { product: a.id, quantity: 1 },
    { product: b.id, quantity: 1 },
  ],
})
if (!placed.ok) throw new Error(placed.message)
const sys = { ...ctx, moneySkip: true, buyerTelegramSkip: true }
await payload.update({
  collection: 'orders',
  id: placed.order.id,
  overrideAccess: true,
  context: sys,
  data: { status: 'shipped' },
})
const order = await payload.update({
  collection: 'orders',
  id: placed.order.id,
  overrideAccess: true,
  context: sys,
  data: { status: 'completed' },
})
ok(!!order.reviewAsk?.receivedAt, `«Отримане» dated: ${order.reviewAsk?.receivedAt}`)
const received = Date.parse(order.reviewAsk!.receivedAt!)

const early = await reviewAskDaily(payload, new Date(received + 5 * DAY))
const afterEarly = await payload.findByID({
  collection: 'orders',
  id: order.id,
  overrideAccess: true,
})
ok(!afterEarly.reviewAsk?.sentAt, `too early: ${JSON.stringify(early)}`)
const run = await reviewAskDaily(payload, new Date(received + 13 * DAY))
const asked = await payload.findByID({ collection: 'orders', id: order.id, overrideAccess: true })
ok(
  asked.reviewAsk?.via === 'email',
  `asked at +13 days: ${JSON.stringify(run)}, via ${asked.reviewAsk?.via}`,
)
await reviewAskDaily(payload, new Date(received + 14 * DAY))
const again = await payload.findByID({ collection: 'orders', id: order.id, overrideAccess: true })
ok(again.reviewAsk?.sentAt === asked.reviewAsk?.sentAt, 'a second run leaves it')

const ref = new URL(reviewLink(order.orderNumber!, 'email')).pathname.split('/').pop()!
const page = await reviewPagePayload(payload, ref)
ok(
  page?.items.length === 2 && page.items.every((i) => !i.rated),
  `page lists both products: ${page?.items.map((i) => i.title).join(' · ')}`,
)
ok(page?.reward === '−10% за відгук із фото', `photo reward shown: ${page?.reward}`)
ok(
  (await reviewPagePayload(payload, `${order.orderNumber}.0000000000000000`)) === null,
  'a forged link opens nothing',
)

const png = await sharp({ create: { width: 64, height: 64, channels: 3, background: '#4a8a42' } })
  .png()
  .toBuffer()
const photo = { data: png, mimetype: 'image/png', name: 'p.png', size: png.length }
const r1 = await submitReview(
  payload,
  { product: a.id, rating: 5, name: 'Ірина', text: 'Дуже сподобалось, беру ще.', order: ref },
  '10.0.0.1',
  [photo],
)
ok(r1.ok, `review from the link: ${JSON.stringify(r1)}`)
const { docs: mine } = await payload.find({
  collection: 'reviews',
  where: { orderNumber: { equals: order.orderNumber } },
  overrideAccess: true,
  depth: 0,
})
const review = mine[0]
ok(
  review?.verified &&
    review.email === form.email &&
    review.photos?.length === 1 &&
    review.status === 'pending',
  `verified, the order's e-mail, 1 photo, pending`,
)
const dup = await submitReview(
  payload,
  { product: a.id, rating: 4, name: 'Ірина', text: 'Ще раз про те саме.', order: ref },
  '10.0.0.1',
)
ok(!dup.ok, `the same product again refused: ${dup.message}`)
const notIn = await submitReview(
  payload,
  { product: other.id, rating: 4, name: 'Ірина', text: 'Цього не купувала.', order: ref },
  '10.0.0.1',
)
ok(!notIn.ok, `a product not in the order refused: ${notIn.message}`)
ok(
  (await reviewPagePayload(payload, ref))?.items.find((i) => i.id === a.id)?.rated === 5,
  'the page shows it rated',
)

await payload.update({
  collection: 'reviews',
  id: review.id,
  overrideAccess: true,
  context: { ...ctx, rewardSkip: true },
  data: { status: 'approved' },
})
const reward = await rewardPhotoReview(payload, review.id)
ok(
  /^PHOTO-[A-Z0-9]{6}$/.test(reward?.code ?? '') && reward?.via === 'email',
  `photo reward: ${JSON.stringify(reward)}`,
)
ok((await rewardPhotoReview(payload, review.id)) === null, 'only once')
const { totalDocs: codes } = await payload.count({
  collection: 'discount-codes',
  where: { code: { equals: reward?.code ?? '-' } },
  overrideAccess: true,
})
ok(codes === 1, 'the code exists, one use')

// An old received order: too late to ask
const old = await placeOrder(payload, {
  form: { ...form, phone: form.phone.replace(/\d$/, (d) => String((Number(d) + 1) % 10)) },
  items: [{ product: b.id, quantity: 1 }],
})
if (!old.ok) throw new Error(old.message)
const oldDone = await payload.update({
  collection: 'orders',
  id: old.order.id,
  overrideAccess: true,
  context: sys,
  data: { status: 'completed' },
})
await reviewAskDaily(payload, new Date(Date.parse(oldDone.reviewAsk!.receivedAt!) + 50 * DAY))
ok(
  (await payload.findByID({ collection: 'orders', id: old.order.id, overrideAccess: true }))
    .reviewAsk?.via === 'late',
  'an order received 50 days ago is «late»',
)

process.exit()
