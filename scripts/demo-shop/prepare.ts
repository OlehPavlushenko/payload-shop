// The demo shop, last step of `pnpm demo:shop fill`: the owner to log in with, managers' Telegram and e-mails emptied,
// the shop open and out of «Режим демо». Refuses any database but data/demo. Payload Local API, hooks skipped.
import path from 'node:path'

import config from '@payload-config'
import { getPayload } from 'payload'

import { DEMO_OWNER } from './owner.mjs'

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
  data: { closed: false, hideFromSearch: false },
})
await payload.create({
  collection: 'users',
  overrideAccess: true,
  disableVerificationEmail: true,
  context,
  data: { ...DEMO_OWNER, roles: ['admin'], _verified: true } as never,
})
process.exit(0)
