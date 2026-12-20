// Checks the subscriptions' nightly job (lib/subscriptionRemind.server subscriptionsDaily) on a COPY of a database that has
// subscriptions (e.g. data/smoke/smoke.db after `pnpm test:smoke`): moves the first active one to «in 2 days» →
// expects a reminder; then to «3 days ago» → expects «Потрібен дзвінок» (or a skip, by the setting). Prints the
// timeline. Run: DATABASE_URL=file:./data/smoke/smoke.db OUTBOUND_OFF=1 PAYLOAD_PUSH=false pnpm payload run scripts/subscriptions-check.ts
import config from '@payload-config'
import { getPayload } from 'payload'

import { kyivDay } from '@/lib/subscriptionKit.server'
import { subscriptionsDaily } from '@/lib/subscriptionRemind.server'

if (!/data\/(smoke|scale)/.test(process.env.DATABASE_URL ?? ''))
  throw new Error('Run it on data/smoke or data/scale only')
const payload = await getPayload({ config })
const { docs } = await payload.find({
  collection: 'subscriptions',
  where: { status: { equals: 'active' } },
  limit: 1,
  overrideAccess: true,
})
const sub = docs[0]
if (!sub) throw new Error('No active subscription: run the smoke tests first')
const at = (n: number) =>
  `${new Date(Date.parse(`${kyivDay()}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)}T12:00:00.000Z`
const reset = { remindedAt: null, dayRemindedAt: null, needsCall: false }

await payload.update({
  collection: 'subscriptions',
  id: sub.id,
  overrideAccess: true,
  data: { nextDate: at(2), cycle: reset },
})
console.log('in 2 days →', await subscriptionsDaily(payload))
await payload.update({
  collection: 'subscriptions',
  id: sub.id,
  overrideAccess: true,
  data: { nextDate: at(-3) },
})
console.log('3 days ago →', await subscriptionsDaily(payload))
const after = await payload.findByID({
  collection: 'subscriptions',
  id: sub.id,
  overrideAccess: true,
})
console.log('needsCall', after.cycle?.needsCall, 'next', after.nextDate?.slice(0, 10))
for (const e of after.timeline ?? []) console.log(' ·', e.kind, '—', e.note)
process.exit(0)
