// The demo shop, last step of `pnpm demo:shop fill`: the owner to log in with and their buyer's cabinet (./cabinet), managers' Telegram and e-mails emptied,
// the shop open but hidden from search engines, the promotions on (./promos). Refuses any database but data/demo. Payload Local API, hooks skipped.
import path from 'node:path'

import config from '@payload-config'
import { getPayload } from 'payload'

import { cabinet } from './cabinet'
import { DEMO_OWNER } from './owner.mjs'
import { promos } from './promos'

const file = path.resolve((process.env.DATABASE_URL ?? '').replace(/^file:/, ''))
if (file !== path.resolve('data/demo/shop.db')) {
  console.error('demo-shop: only the copy in data/demo may be written')
  process.exit(1)
}
const payload = await getPayload({ config })
const context = { disableRevalidate: true, buyerTelegramSkip: true, skipHooks: true }

const cs = await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })
await payload.updateGlobal({
  slug: 'checkout-settings',
  overrideAccess: true,
  context,
  data: {
    notify: { ...cs.notify, telegram: [], emails: '' },
    fiscal: { ...cs.fiscal, cardAuto: false },
  },
})
await payload.updateGlobal({
  slug: 'store-access',
  overrideAccess: true,
  context,
  // Never a second shop in Google; the admin home says nothing about it to a guest (Dashboard)
  data: { closed: false, hideFromSearch: true },
})
const owner = await payload.create({
  collection: 'users',
  overrideAccess: true,
  disableVerificationEmail: true,
  context,
  data: { ...DEMO_OWNER, roles: ['admin'], _verified: true } as never,
})
await cabinet(payload, context, owner.id)
if (process.env.DEMO_PLAIN !== '1') await promos(payload, context)
process.exit(0)
