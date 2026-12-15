// Scale test check: the catalogue scope read with plain SQL (lib/catalog/scope.server scopeFromSql) must equal the
// Local API read (scopeFromApi) — for all products and for every category — and how long each takes; the admin's
// product counts per category (lib/categories/tree.server productCounts) must equal a count over all products. Read-only.
// Run: payload run scripts/scale/check-scope.ts (any DATABASE_URL). Exit 1 on a difference.
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { scopeFromApi, scopeFromSql } from '@/lib/catalog/scope.server'
import { productCounts } from '@/lib/categories/tree.server'

const payload = await getPayload({ config: configPromise })
const norm = (docs: Record<string, unknown>[]) =>
  JSON.stringify(
    docs
      .map((d) => ({
        id: d.id,
        form: d.form ?? null,
        purpose: d.purpose ?? [],
        features: d.features ?? [],
        categories: ((d.categories ?? []) as (number | { id: number })[]).map((c) =>
          typeof c === 'object' ? c.id : c,
        ),
        price: d.priceInUAH ?? null,
        old: d.compareAtPriceInUAH ?? null,
        rating: d.ratingAvg ?? null,
        variants: !!d.enableVariants,
        inventory: d.inventory ?? null,
      }))
      .sort((a, b) => (a.id as number) - (b.id as number)),
  )
const { docs: cats } = await payload.find({
  collection: 'categories',
  pagination: false,
  depth: 0,
  select: { title: true },
})
let bad = 0
let sqlMs = 0
let apiMs = 0
for (const id of [undefined, null, ...cats.map((c) => c.id)]) {
  let t = performance.now()
  const fast = await scopeFromSql(payload, id)
  sqlMs += performance.now() - t
  t = performance.now()
  const api = await scopeFromApi(payload, id)
  apiMs += performance.now() - t
  if (!fast || norm(fast as never) !== norm(api as never)) {
    bad++
    if (bad < 4)
      console.log(
        'DIFF category',
        id,
        fast?.length,
        api.length,
        norm((fast ?? []) as never).slice(0, 300),
        '\n',
        norm(api as never).slice(0, 300),
      )
  }
}
const t0 = performance.now()
const counts = await productCounts(payload)
const countMs = performance.now() - t0
const { docs: all } = await payload.find({
  collection: 'products',
  pagination: false,
  depth: 0,
  overrideAccess: true,
  select: { categories: true, _status: true },
})
const want = new Map<number, { all: number; live: number }>()
for (const p of all)
  for (const id of new Set(
    ((p.categories ?? []) as (number | { id: number })[]).map((c) =>
      typeof c === 'object' ? c.id : c,
    ),
  )) {
    const c = want.get(id) ?? { all: 0, live: 0 }
    c.all++
    if (p._status === 'published') c.live++
    want.set(id, c)
  }
const countBad = [...new Set([...want.keys(), ...counts.keys()])].filter(
  (id) => JSON.stringify(want.get(id)) !== JSON.stringify(counts.get(id)),
)
if (countBad.length) bad++
console.log(
  `category counts: ${counts.size} categories in ${Math.round(countMs)} ms, different: ${countBad.length}`,
)
console.log(
  `scopes checked: ${cats.length + 2}, different: ${bad}; SQL ${Math.round(sqlMs)} ms, Local API ${Math.round(apiMs)} ms`,
)
process.exit(bad ? 1 : 0)
