// A catalogue page's scope for the filters: every published product of a category (or of a search on /shop) as the
// filters see it (lib/filters FacetProduct + id), the variant values worth a filter and the «Зі знижкою» ids.
// Shared by components/catalog/CatalogView and GET /next/catalog/facets, which counts the filters on the server for
// a big category (SERVER_FACETS_FROM products and more): then the browser gets the counts, not the product list.
// The endpoint keeps a scope for SCOPE_TTL so the clicks in the filter sheet don't reread the products each time.
// Uses the Payload Local API, lib/variantFacets.server, lib/categoryTree, discounts/promoBadges.server.
import type { Payload, Where } from 'payload'

import { getPromoBadges } from '@/lib/discounts/promoBadges.server'
import type { FacetProduct } from '@/lib/filters'
import { getCategoryTree } from '@/lib/categoryTree'
import { saleProductIds } from '@/lib/productFilters'
import { optionsWorthFiltering, variantFacets, type VariantOpt } from '@/lib/variantFacets.server'

/** From this many products in a scope the filters count on the server (FACETS_SERVER_FROM in .env for tests). */
export const SERVER_FACETS_FROM = Number(process.env.FACETS_SERVER_FROM) || 600
const SCOPE_TTL = 20_000

export type ScopeProduct = FacetProduct & { id: number }
export type CatalogScope = {
  products: ScopeProduct[]
  /** Variant values some products differ by (the filter groups of colours, sizes…). */
  options: VariantOpt[]
  byProduct: Map<number, string[]>
  onSale: Set<number>
}

/** The `where` of a catalogue page before the filters: published, the category, the search words. */
export function scopeWhere(categoryId: number | null | undefined, q: string | undefined): Where[] {
  return [
    { _status: { equals: 'published' } },
    ...(q ? [{ or: [{ title: { like: q } }, { description: { like: q } }] }] : []),
    ...(categoryId !== undefined ? [{ categories: { contains: categoryId ?? -1 } }] : []),
  ]
}

export async function catalogScope(payload: Payload, categoryId: number | null | undefined, q?: string): Promise<CatalogScope> {
  const [{ docs }, tree] = await Promise.all([
    payload.find({
      collection: 'products',
      draft: false,
      overrideAccess: false,
      depth: 0,
      pagination: false,
      where: { and: scopeWhere(categoryId, q) },
      select: {
        form: true,
        purpose: true,
        features: true,
        categories: true,
        priceInUAH: true,
        compareAtPriceInUAH: true,
        ratingAvg: true,
        enableVariants: true,
        inventory: true,
      },
    }),
    getCategoryTree(),
  ])
  const brandSlugById = new Map(tree.brands.map((b) => [b.id, b.slug]))
  // Colours, sizes… of the products' variants in stock; a type only one product has is no filter
  const variants = await variantFacets(payload, docs.filter((p) => p.enableVariants).map((p) => p.id))
  const options = optionsWorthFiltering(variants.byProduct, variants.options)
  // «Зі знижкою»: an old price or an automatic promo on the card (the same rule as the card's badge)
  const onSale = saleProductIds(docs, await getPromoBadges())
  const products: ScopeProduct[] = docs.map((p) => ({
    id: p.id,
    opts: variants.byProduct.get(p.id) ?? [],
    form: p.form ?? null,
    purpose: (p.purpose ?? []) as string[],
    features: (p.features ?? []) as string[],
    brands: (p.categories ?? [])
      .map((c) => brandSlugById.get(typeof c === 'object' ? c.id : c))
      .filter((b): b is string => !!b),
    cats: [],
    price: p.priceInUAH != null ? Math.round(p.priceInUAH / 100) : null,
    available: !!p.enableVariants || (p.inventory ?? 0) > 0,
    sale: onSale.has(p.id),
    rating: p.ratingAvg ?? 0,
  }))
  return { products, options, byProduct: variants.byProduct, onSale }
}

type Kept = { at: number; scope: Promise<CatalogScope> }
const g = globalThis as { __catalogScopes?: Map<string, Kept> }
const kept = (g.__catalogScopes ??= new Map())

/** catalogScope kept for SCOPE_TTL per category / search (the facets endpoint's repeated clicks). */
export function keptScope(payload: Payload, categoryId: number | null | undefined, q?: string) {
  const key = `${categoryId ?? 'all'}|${q ?? ''}`
  const now = Date.now()
  for (const [k, v] of kept) if (now - v.at > SCOPE_TTL) kept.delete(k)
  const hit = kept.get(key)
  if (hit) return hit.scope
  const scope = catalogScope(payload, categoryId, q)
  kept.set(key, { at: now, scope })
  scope.catch(() => kept.delete(key))
  return scope
}
