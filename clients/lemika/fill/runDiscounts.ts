// Runs ./discounts and ./assistant alone on the database from DATABASE_URL (the local copy or the online shop), without refilling the rest:
//   DATABASE_URL=… FILES_DIR=… CLIENT=lemika PAYLOAD_PUSH=false OUTBOUND_OFF=1 JOBS_OFF=1 pnpm payload run clients/lemika/fill/runDiscounts.ts
import config from '@payload-config'
import { getPayload } from 'payload'

import { fillAssistant } from './assistant'
import { fillDiscounts } from './discounts'

if (process.env.CLIENT !== 'lemika' || !/lemika/.test(process.env.DATABASE_URL ?? '')) {
  console.error('lemika: set CLIENT=lemika and its own DATABASE_URL')
  process.exit(1)
}
const payload = await getPayload({ config })
await fillDiscounts(payload)
await fillAssistant(payload)
console.log('discounts and assistant done')
process.exit(0)
