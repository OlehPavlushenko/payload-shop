// Runs ./pasta, then ./discounts (the builders with the pasta's colours) on the database from DATABASE_URL (the local copy or the online shop):
//   DATABASE_URL=… FILES_DIR=… CLIENT=lemika PAYLOAD_PUSH=false OUTBOUND_OFF=1 JOBS_OFF=1 pnpm payload run clients/lemika/fill/runPasta.ts
import config from '@payload-config'
import { getPayload } from 'payload'

import { fillDiscounts } from './discounts'
import { mergePasta } from './pasta'

if (process.env.CLIENT !== 'lemika' || !/lemika/.test(process.env.DATABASE_URL ?? '')) {
  console.error('lemika: set CLIENT=lemika and its own DATABASE_URL')
  process.exit(1)
}
const payload = await getPayload({ config })
await mergePasta(payload)
await fillDiscounts(payload)
console.log('pasta and discounts done')
process.exit(0)
