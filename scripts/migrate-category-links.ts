// One-off, re-runnable: rewrites saved links «/shop?category=<slug>[&…]» to the category's own address
// (/catalog/<slug> or /brands/<slug>, lib/categoryPath) in the Header, Footer and Promo globals, every page and
// every category's layout and blog post — only those strings change, everything else (a manager's edits) stays. Then asks the
// running storefront to drop its caches. Run: pnpm payload run scripts/migrate-category-links.ts
import config from '@payload-config'
import { getPayload } from 'payload'

import { categoryPath } from '../src/lib/categoryPath'

const payload = await getPayload({ config })
const { docs: cats } = await payload.find({
  collection: 'categories',
  pagination: false,
  depth: 0,
  select: { slug: true, kind: true },
})
const kind = new Map(cats.map((c) => [c.slug, c.kind]))

let changed = 0
const fix = (v: unknown): unknown => {
  if (typeof v === 'string') {
    return v.replace(/\/shop\?category=([a-z0-9-]+)(&[^"'\s]*)?/g, (_, slug: string, rest = '') => {
      changed++
      return `${categoryPath(slug, kind.get(slug))}${rest ? `?${rest.slice(1)}` : ''}`
    })
  }
  if (Array.isArray(v)) return v.map(fix)
  if (v && typeof v === 'object')
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, fix(x)]))
  return v
}
const context = { disableRevalidate: true }

for (const slug of ['header', 'footer', 'promo'] as const) {
  const before = changed
  const doc = await payload.findGlobal({ slug, depth: 0 })
  const next = fix(doc) as typeof doc
  if (changed > before) {
    await payload.updateGlobal({ slug, data: next as never, depth: 0, context })
    console.log(`${slug}: ${changed - before}`)
  }
}
for (const collection of ['pages', 'categories', 'posts'] as const) {
  const { docs } = await payload.find({ collection, pagination: false, depth: 0, draft: false })
  for (const doc of docs) {
    const before = changed
    const next = fix(doc) as Record<string, unknown>
    if (changed > before) {
      const { id, createdAt, updatedAt, ...data } = next
      void createdAt
      void updatedAt
      await payload.update({ collection, id: id as number, data: data as never, depth: 0, context })
      console.log(`${collection}/${(doc as { slug?: string }).slug}: ${changed - before}`)
    }
  }
}
console.log(`links rewritten: ${changed}`)

const serverUrl = process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000'
await fetch(`${serverUrl}/next/revalidate`, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'x-revalidate-secret': process.env.PAYLOAD_SECRET ?? '',
  },
  body: JSON.stringify({ tags: ['global_header', 'global_footer', 'global_promo'], paths: ['/'] }),
}).catch(() => {})
process.exit(0)
