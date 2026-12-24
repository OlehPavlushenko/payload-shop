// Smoke tests, step 2 of the server start (run by tests/smoke/server.mjs with `payload run`, DATABASE_URL = the
// copy in data/smoke): makes the copy safe and testable — managers' Telegram chats and e-mails emptied, automatic
// fiscal receipts off, cash-on-delivery guardrails off, the shop open (no coming-soon page), every app («Додатки») on so all of them are tested — and creates the test admin, manager and content manager
// (tests/smoke/env.ts), a received order for the «курс закінчується» link (SMOKE_REORDER), and a site chat thread with one assistant's answer to rate (SMOKE_CHAT).
// Never runs against the dev DB: it refuses any DATABASE_URL outside data/smoke (and data/scale, the scale test copy). Payload Local API, hooks skipped.
import config from '@payload-config'
import { getPayload } from 'payload'

import { existsSync, writeFileSync } from 'node:fs'

import { FEATURES, type FeatureKey } from '@/features/catalog'
import { clientConfig } from '@/lib/features'
import { placeOrder } from '@/lib/checkout/placeOrder.server'
import { reorderLink } from '@/lib/reorder.server'
import { reviewLink } from '@/lib/reviewAsk.server'
import { ensureDemoAb } from '../../scripts/lib/demo-ab'

import {
  SMOKE_ADMIN,
  SMOKE_BUYER,
  SMOKE_CHAT,
  SMOKE_REORDER,
  SMOKE_SHOP_FILE,
  SMOKE_STAFF,
} from './env'

if (!/data[\/](smoke|scale)[\/]/.test(process.env.DATABASE_URL ?? '')) {
  console.error(
    `prepare: refusing DATABASE_URL=${process.env.DATABASE_URL} (only the copies in data/smoke, data/scale)`,
  )
  process.exit(1)
}

const payload = await getPayload({ config })
const smokeClient = process.env.SMOKE_CLIENT
const context = { disableRevalidate: true, buyerTelegramSkip: true, skipHooks: true }

const cs = await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })
await payload.updateGlobal({
  slug: 'checkout-settings',
  overrideAccess: true,
  context,
  // «Накладений платіж: захист від відмов» off: the cash checkout test is a new buyer (no prepayment step);
  // scripts/cod-guard-check.ts covers the rules
  data: {
    notify: { ...cs.notify, telegram: [], emails: '' },
    fiscal: { ...cs.fiscal, cardAuto: false },
    codGuard: { prepay: null, prepayFor: null, maxAmount: null, refusals: null, riskFrom: null },
  },
})
await payload.updateGlobal({
  slug: 'store-access',
  overrideAccess: true,
  context,
  data: { closed: false, hideFromSearch: false },
})
await payload.updateGlobal({
  slug: 'shop-apps',
  overrideAccess: true,
  context,
  data: {
    enabled: Object.fromEntries(Object.keys(FEATURES).map((k) => [k, true])),
    // Another client's shop: its own config decides, not the choice saved in the copied database
    ...(smokeClient ? { offered: null } : {}),
  },
})
if (smokeClient) {
  await payload.updateGlobal({
    slug: 'site-theme',
    overrideAccess: true,
    context,
    data: { preset: null },
  })
}
const { offered } = await payload.findGlobal({ slug: 'shop-apps', depth: 0, overrideAccess: true })
const offer = (offered ?? {}) as Partial<Record<FeatureKey, boolean>>
// For the tests: what this shop has (fixtures needsApp / needsDefault)
writeFileSync(
  SMOKE_SHOP_FILE,
  JSON.stringify({
    client: smokeClient || null,
    apps: (Object.keys(FEATURES) as FeatureKey[]).filter(
      (k) => offer[k] ?? clientConfig.features[k],
    ),
    ownCard: !!smokeClient && existsSync(`clients/${smokeClient}/theme/ProductCard.tsx`),
  }),
)

await payload.delete({
  collection: 'users',
  where: { email: { equals: SMOKE_ADMIN.email } },
  overrideAccess: true,
  context,
})
await payload.create({
  collection: 'users',
  overrideAccess: true,
  disableVerificationEmail: true,
  context,
  data: { ...SMOKE_ADMIN, name: 'Smoke test', roles: ['admin'], _verified: true } as never,
})
for (const [role, who] of Object.entries({ ...SMOKE_STAFF, customer: SMOKE_BUYER })) {
  await payload.delete({
    collection: 'users',
    where: { email: { equals: who.email } },
    overrideAccess: true,
    context,
  })
  await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context,
    data: { ...who, name: `Smoke ${role}`, roles: [role], _verified: true } as never,
  })
}
await payload.delete({
  collection: 'chat-threads',
  where: { key: { equals: SMOKE_CHAT.key } },
  overrideAccess: true,
  context,
})
const at = new Date().toISOString()
await payload.create({
  collection: 'chat-threads',
  overrideAccess: true,
  context,
  data: {
    key: SMOKE_CHAT.key,
    token: SMOKE_CHAT.token,
    name: 'Смоук Покупець',
    contact: '+380671112233',
    status: 'open',
    needsReply: false,
    lastMessageAt: at,
    unreadBuyer: 0,
    page: '/',
    messages: [
      { from: 'buyer', text: SMOKE_CHAT.question, at },
      { from: 'manager', by: 'AI-помічник', text: SMOKE_CHAT.answer, at },
    ],
    tgMessages: [],
  },
})
// A received order whose «курс закінчується» link the reorder test opens and whose review page review-ask.spec opens
// (their references in SMOKE_REORDER_FILE); command-palette.admin.spec finds it by its number
const { docs: forReorder } = await payload.find({
  collection: 'products',
  where: {
    and: [
      { enableVariants: { not_equals: true } },
      { inventory: { greater_than: 20 } },
      { _status: { equals: 'published' } },
    ],
  },
  limit: 1,
  depth: 0,
  overrideAccess: true,
})
if (forReorder[0]) {
  const placed = await placeOrder(payload, {
    form: {
      fullName: SMOKE_REORDER.name,
      email: 'smoke-reorder@example.test',
      phone: '+380 50 123 45 67',
      carrier: 'np',
      method: 'warehouse',
      city: 'Київ',
      cityRef: '8d5a980d-391c-11dd-90d9-001a92567626',
      point: 'Відділення №1: вул. Пирогівський шлях, 135',
      pointRef: '1ec09d88-e1c2-11e3-8c4a-0050568002cf',
      payment: 'cod',
    },
    items: [{ product: forReorder[0].id, quantity: 1 }],
  })
  if (placed.ok) {
    await payload.update({
      collection: 'orders',
      id: placed.order.id,
      overrideAccess: true,
      context: { ...context, moneySkip: true },
      data: { status: 'completed' },
    })
    const ref = new URL(reorderLink(placed.order.orderNumber!, 'email')).searchParams.get('reorder')
    // The same received order's «Як вам покупка?» page (tests/smoke/review-ask.spec)
    const reviewRef = new URL(reviewLink(placed.order.orderNumber!, 'email')).pathname
      .split('/')
      .pop()
    writeFileSync(
      SMOKE_REORDER.file,
      JSON.stringify({
        ref,
        reviewRef,
        title: forReorder[0].title,
        number: placed.order.orderNumber,
      }),
    )
  }
}
// A/B tests: none running, the demo one as a fresh draft without counts (tests/smoke/ab.admin.spec)
await payload.update({
  collection: 'ab-tests',
  where: { status: { equals: 'running' } },
  overrideAccess: true,
  context,
  data: { status: 'stopped' },
})
await payload.delete({
  collection: 'ab-stats',
  where: { id: { exists: true } },
  overrideAccess: true,
  context,
})
const demoAb = await ensureDemoAb(payload, context)
if (demoAb) {
  await payload.update({
    collection: 'ab-tests',
    id: demoAb.id,
    overrideAccess: true,
    context,
    data: { status: 'draft', startedAt: null, stoppedAt: null, winner: null },
  })
}
payload.logger.info(`smoke: copy prepared, admin ${SMOKE_ADMIN.email} created`)
process.exit(0)
