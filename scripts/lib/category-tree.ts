// Sets each category's kind and parent from the store's main menu (theme import): a top menu item linking a
// collection → «section»; its sub-items → «category» with that parent; items under «Бренди» (and the known brand
// collections, lib/productFilters BRAND_CATEGORIES) → «brand» without a parent; collections in no menu (hits,
// start box…) → «collection». A brand that also sits under a section (Green Max under «Для дому») stays a brand:
// its breadcrumbs read «Бренди». Re-runnable. Uses the Payload Local API and lib/shopify-links' path rule.
import type { Payload, RequestContext } from 'payload'

import { BRAND_CATEGORIES } from '../../src/lib/productFilters'

type MenuItem = { title?: string; url?: string; items?: MenuItem[] }

const handleOf = (url?: string) => url?.match(/\/collections\/([^/?#]+)/)?.[1] ?? null

export async function applyCategoryTree(
  payload: Payload,
  main: MenuItem[] | undefined,
  context: RequestContext,
) {
  const { docs } = await payload.find({
    collection: 'categories',
    pagination: false,
    depth: 0,
    select: { slug: true },
  })
  const id = new Map(docs.map((d) => [d.slug ?? '', d.id]))

  const brands = new Set(BRAND_CATEGORIES)
  const plan = new Map<
    string,
    { kind: 'section' | 'category' | 'brand' | 'collection'; parent: number | null; order?: number }
  >()
  for (const top of main ?? []) {
    const isBrandsItem = /бренд/i.test(top.title ?? '')
    for (const sub of top.items ?? [])
      if (isBrandsItem && handleOf(sub.url)) brands.add(handleOf(sub.url)!)
    const topHandle = handleOf(top.url)
    if (!topHandle || isBrandsItem || !id.has(topHandle)) continue
    plan.set(topHandle, { kind: 'section', parent: null, order: plan.size })
    for (const [i, sub] of (top.items ?? []).entries()) {
      const h = handleOf(sub.url)
      if (h && id.has(h) && !plan.has(h))
        plan.set(h, { kind: 'category', parent: id.get(topHandle)!, order: i })
    }
  }
  for (const b of brands) if (id.has(b)) plan.set(b, { kind: 'brand', parent: null })

  const counts: Record<string, number> = {}
  for (const [slug, catId] of id) {
    const p = plan.get(slug) ?? { kind: 'collection' as const, parent: null }
    await payload.update({
      collection: 'categories',
      id: catId,
      data: { kind: p.kind, parent: p.parent, sortOrder: p.order ?? null },
      context,
    })
    counts[p.kind] = (counts[p.kind] ?? 0) + 1
  }
  return counts
}
