// temp: re-run the demo home curation
import { getPayload } from 'payload'
import config from '@payload-config'
import { curateDemoHome } from './lib/demo-home'
const p = await getPayload({ config })
console.log(await curateDemoHome(p, { disableRevalidate: true }))
await fetch('http://localhost:3000/next/revalidate', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-revalidate-secret': process.env.PAYLOAD_SECRET ?? '' }, body: JSON.stringify({ paths: ['/'] }) })
process.exit(0)
