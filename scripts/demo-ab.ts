// Demo A/B test «Хіти перед категоріями» on the home page (scripts/lib/demo-ab.ts), then drops the storefront caches.
// Run: pnpm demo:ab. Uses the Payload Local API.
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { ensureDemoAb } from './lib/demo-ab'

const payload = await getPayload({ config: configPromise })
const t = await ensureDemoAb(payload)
console.log(
  t
    ? `experiment #${t.id} «${t.title}» (${t.status})`
    : 'the home page has no product list below the top blocks — nothing done',
)

const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
await fetch(`${serverUrl}/next/revalidate`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-revalidate-secret': process.env.PAYLOAD_SECRET ?? '',
  },
  body: JSON.stringify({ paths: ['/'], tags: ['ab-tests'] }),
}).catch(() => {})
process.exit(0)
