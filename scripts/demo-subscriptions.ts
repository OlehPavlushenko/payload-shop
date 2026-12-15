// Demo data for «Підписка» (re-runnable): only the shop's top consumables can be subscribed — the shop rule
// «Лише позначені в товарі», packs per delivery by how long a pack lasts, and «Дозволити» on the products below
// (by title; their «Вистачає на» gives the plans: 15 days → every 15 days 1 pack, every 30 days 2, every 45 days 3).
// Every other product goes back to «Як у магазині» (= not offered). Then drops the storefront caches.
// Run: pnpm demo:subscriptions
import config from '@payload-config'
import { getPayload } from 'payload'

const TOP = [
  'Collagen Active',
  'Mix Protein Slim',
  'Intellect',
  'Germicid',
  'Omega Complex+',
  'Anti-Age Code',
  'Еко-засіб для посуду',
]

const payload = await getPayload({ config })
const context = {
  disableRevalidate: true,
  changeSource: { kind: 'import', note: 'Демо «Підписка»' },
}

await payload.updateGlobal({
  slug: 'checkout-settings',
  data: { subscriptions: { allProducts: 'marked', packs: 'supply' } } as never,
  context,
})
console.log('shop: only marked products, packs by supply')

const { docs } = await payload.find({
  collection: 'products',
  pagination: false,
  depth: 0,
  select: { title: true, subscription: true },
})
for (const p of docs) {
  const top = TOP.some((t) => p.title.startsWith(t))
  const mode = p.subscription?.mode ?? 'default'
  const want = top ? 'on' : mode === 'off' ? 'off' : 'default'
  if (mode === want) continue
  await payload.update({
    collection: 'products',
    id: p.id,
    data: { subscription: { ...p.subscription, mode: want } } as never,
    context,
  })
  console.log(`${p.title}: ${want === 'on' ? 'підписка дозволена' : 'як у магазині'}`)
}

const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
await fetch(`${serverUrl}/next/revalidate`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-revalidate-secret': process.env.PAYLOAD_SECRET ?? '',
  },
  body: JSON.stringify({ paths: ['/'] }),
}).catch(() => {})
process.exit(0)
