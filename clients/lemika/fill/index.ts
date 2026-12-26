// Fills Lemika's shop from the old Weblium site: catalogue, pictures, pages, settings, the owner's admin login. Writes
// only data/clients/lemika (its own database and media folder; made empty with `pnpm migrate` on that DATABASE_URL) and
// can be run again: everything is found by address or code and updated — so what was edited in its admin is overwritten.
// Needs data/clients/lemika/source: weblium.csv (the export), offer.txt, seller.json (not in git).
// Run (the client linked first, linked back after: node scripts/theme-link.mjs with CLIENT=lemika, then without):
//   DATABASE_URL=file:./data/clients/lemika/shop.db FILES_DIR=data/clients/lemika CLIENT=lemika PAYLOAD_PUSH=false
//   OUTBOUND_OFF=1 pnpm payload run clients/lemika/fill/index.ts   (then: pnpm client:preview lemika)
import { randomBytes } from 'node:crypto'
import { writeFileSync } from 'node:fs'
import path from 'node:path'

import config from '@payload-config'
import { getPayload } from 'payload'

import { fillCatalogue } from './catalogue'
import { fillClips } from './clips'
import { fillAssistant } from './assistant'
import { fillDiscounts } from './discounts'
import { fillMedia } from './media'
import { fillPages } from './pages'
import { mergePasta, oldPastaAddress } from './pasta'
import { fillSettings } from './settings'

const DIR = 'data/clients/lemika'
const db = path.resolve((process.env.DATABASE_URL ?? '').replace(/^file:/, ''))
if (
  db !== path.resolve(DIR, 'shop.db') ||
  path.resolve(process.env.FILES_DIR ?? '') !== path.resolve(DIR)
) {
  console.error(`lemika: only ${DIR} may be written (set DATABASE_URL and FILES_DIR)`)
  process.exit(1)
}

const payload = await getPayload({ config })
await oldPastaAddress(payload)
const catalogue = await fillCatalogue(payload, `${DIR}/source/weblium.csv`)
console.log('catalogue done')
const brand = await fillMedia(payload, catalogue)
const clips = await fillClips(payload, catalogue)
console.log('clips done')
const { seller } = await fillPages(payload, catalogue, brand, clips, `${DIR}/source`)
console.log('pages done')
await fillSettings(payload, catalogue, brand, seller)
await mergePasta(payload)
await fillDiscounts(payload)
await fillAssistant(payload)
console.log('settings done')

const { totalDocs } = await payload.count({ collection: 'users', overrideAccess: true })
if (!totalDocs) {
  const login = { email: 'owner@lemika.test', password: randomBytes(9).toString('base64url') }
  await payload.create({
    collection: 'users',
    overrideAccess: true,
    disableVerificationEmail: true,
    context: { skipHooks: true, disableRevalidate: true },
    data: { ...login, name: 'Lemika', roles: ['admin'], _verified: true } as never,
  })
  writeFileSync(`${DIR}/owner.txt`, `${login.email}\n${login.password}\n`)
  console.log(`the owner's login: ${DIR}/owner.txt`)
}
process.exit(0)
