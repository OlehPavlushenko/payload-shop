// Clears what testing leaves behind, before a shop goes live (`pnpm clean:test`): orders (numbers start again at
// 1001), checkout drafts, carts, transactions, addresses, interest counters (analytics), site messages, buyer
// accounts (staff stay), newsletter subscribers, the wheel's personal codes, gift certificates and the bonus
// ledger, discount usage counters (the codes stay; generated one-off codes are freed), stock back to the import's 100 for simple products that tests
// sold down, and the e-mail copies in data/emails. Products, categories, pages, settings and
// the staff accounts are kept. Payload Local API (hooks skipped: no Telegram or e-mails); run with the dev server
// up or down. Uses node:fs.
import { readdirSync, rmSync } from 'node:fs'
import path from 'node:path'

import config from '@payload-config'
import { getPayload, type CollectionSlug } from 'payload'

import { STAFF_ROLES } from '@/access/roles'
import { DEMO_STOCK } from './lib/demo-stock'

const payload = await getPayload({ config })
const ctx = { disableRevalidate: true, buyerTelegramSkip: true, skipHooks: true }
const log = (m: string) => payload.logger.info(m)

async function wipe(
  collection: CollectionSlug,
  where: Record<string, unknown> = { id: { exists: true } },
) {
  const r = await payload.delete({
    collection,
    where: where as never,
    overrideAccess: true,
    context: ctx,
  })
  log(`${collection}: ${r.docs.length} deleted`)
}

await wipe('orders')
await wipe('checkout-drafts')
await wipe('carts')
await wipe('transactions')
await wipe('addresses')
await wipe('product-stats')
await wipe('speed-stats')
await wipe('form-submissions')
// Buyer accounts only: every staff role stays (owner, manager, editor, developer, tester — access/roles STAFF_ROLES).
// Roles is a list: filter in code — «not_in» on a list field missed buyers
{
  const { docs } = await payload.find({
    collection: 'users',
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { roles: true },
  })
  const ids = docs
    .filter((u) => !(u.roles ?? []).some((r) => (STAFF_ROLES as string[]).includes(r)))
    .map((u) => u.id)
  if (ids.length)
    await payload.delete({
      collection: 'users',
      where: { id: { in: ids } },
      overrideAccess: true,
      context: ctx,
    })
  log(`users: ${ids.length} deleted`)
}
await wipe('subscribers')
await wipe('chat-threads')
await wipe('gift-cards')
await wipe('bonus-entries')
// Personal codes (the wheel's prizes); the shop's own codes stay
await wipe('discounts', { onlyEmail: { exists: true } })

// Discount codes stay, their usage counters start again
const { docs: codes } = await payload.find({
  collection: 'discounts',
  pagination: false,
  depth: 0,
  overrideAccess: true,
})
for (const c of codes)
  await payload.update({
    collection: 'discounts',
    id: c.id,
    data: { timesUsed: 0 } as never,
    overrideAccess: true,
    context: ctx,
  })
log(`discounts: ${codes.length} counters reset`)
// Generated one-off codes stay (they may be handed out already); their uses go back to zero
const oneOff = await payload.update({
  collection: 'discount-codes',
  where: { timesUsed: { greater_than: 0 } },
  data: { timesUsed: 0, lastOrder: null, usedAt: null } as never,
  overrideAccess: true,
  context: ctx,
})
log(`discount codes: ${oneOff.docs.length} one-off codes freed`)

// Stock that tests took off simple products (the import sets 100 when the shop doesn't track stock)
const { docs: low } = await payload.find({
  collection: 'products',
  where: { and: [{ enableVariants: { not_equals: true } }, { inventory: { less_than: 100 } }] },
  pagination: false,
  depth: 0,
  draft: true,
  overrideAccess: true,
  select: { inventory: true, slug: true },
})
// The demo's own stock cases (out of stock, «Залишилось 3») stay as they are
for (const p of low.filter((x) => !(x.slug && x.slug in DEMO_STOCK)))
  await payload.update({
    collection: 'products',
    id: p.id,
    data: { inventory: 100 },
    overrideAccess: true,
    context: ctx,
  })
log(`products: stock back to 100 on ${low.length}`)

// The e-mail copies written without SMTP
const dir = path.resolve(process.cwd(), 'data/emails')
let files = 0
try {
  for (const f of readdirSync(dir))
    if (f.endsWith('.html')) {
      rmSync(path.join(dir, f))
      files++
    }
} catch {
  // no folder: nothing to remove
}
log(`data/emails: ${files} removed`)

// Drop the storefront caches of the running server (scripts run outside Next)
try {
  await fetch(`${process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'}/next/revalidate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-revalidate-secret': process.env.PAYLOAD_SECRET ?? '',
    },
    body: JSON.stringify({ paths: ['/'] }),
  })
} catch {
  // server not running
}
process.exit(0)
