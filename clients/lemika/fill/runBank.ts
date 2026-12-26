// Adds «Переказ на рахунок» to a shop that is already filled: the checkout's payments and the words about paying on the
// pages; run again — nothing changes. The bank details themselves are typed in the admin (Оформлення й доставка → Оплата).
// Then run ./runDiscounts.ts (the assistant's answers). Uses ./pages texts, the Payload Local API.
//   DATABASE_URL=… FILES_DIR=… CLIENT=lemika PAYLOAD_PUSH=false OUTBOUND_OFF=1 JOBS_OFF=1 pnpm payload run clients/lemika/fill/runBank.ts
import config from '@payload-config'
import { getPayload } from 'payload'

import { BANK, FAQ } from './pages'

if (process.env.CLIENT !== 'lemika' || !/lemika/.test(process.env.DATABASE_URL ?? '')) {
  console.error('lemika: set CLIENT=lemika and its own DATABASE_URL')
  process.exit(1)
}
const payload = await getPayload({ config })
const context = { disableRevalidate: true, skipHooks: true }

const settings = await payload.findGlobal({
  slug: 'checkout-settings',
  depth: 0,
  overrideAccess: true,
})
if (!settings.payments?.includes('bank'))
  await payload.updateGlobal({
    slug: 'checkout-settings',
    overrideAccess: true,
    context,
    data: { ...settings, payments: ['card', 'bank', 'cod'] } as never,
  })

const { docs } = await payload.find({
  collection: 'pages',
  pagination: false,
  depth: 0,
  overrideAccess: true,
})
for (const page of docs) {
  let changed = false
  const layout = page.layout.map((b) => {
    if (b.blockType === 'faq')
      return {
        ...b,
        questions: (b.questions ?? []).map((q) => {
          if (q.question !== FAQ.payment.question || q.answer === FAQ.payment.answer) return q
          changed = true
          return { ...q, answer: FAQ.payment.answer }
        }),
      }
    if (b.blockType !== 'imageFeatures' || b.visual !== 'payment') return b
    const features = b.features ?? []
    if (features.some((f) => f.title === BANK.title)) return b
    changed = true
    return { ...b, features: [...features.slice(0, 1), BANK, ...features.slice(1)] }
  })
  if (!changed) continue
  await payload.update({
    collection: 'pages',
    id: page.id,
    overrideAccess: true,
    context,
    data: { layout } as never,
  })
  console.log(`page ${page.slug}`)
}
console.log('bank transfer is on')
process.exit(0)
