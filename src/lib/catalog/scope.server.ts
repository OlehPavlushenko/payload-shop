// A catalogue page's scope for the filters: every published product of a category (or of a search on /shop) as the
// filters see it (lib/filters FacetProduct + id), the variant values worth a filter and the «Зі знижкою» ids.
// Shared by components/catalog/CatalogView and GET /next/catalog/facets, which counts the filters on the server for
// a big category (SERVER_FACETS_FROM products and more): then the browser gets the counts, not the product list.
// The pages and the endpoint keep a scope for SCOPE_TTL (keptScope), so visitors and the clicks in the filter sheet
// don't reread the products each time.
// At 10k products the products are read with plain SQL on SQLite (scopeFromSql), else the Local API.
// Uses the Payload Local API, lib/variantFacets.server, lib/categoryTree, discounts/promoBadges.server.
import type { Payload, Where } from 'payload'
import { sql } from '@payloadcms/db-sqlite'

import { getPromoBadges } from '@/lib/discounts/promoBadges.server'
import type { FacetProduct } from '@/lib/filters'
import { getCategoryTree } from '@/lib/categoryTree'
import { featureOn } from '@/lib/features'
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

type ScopeDoc = {
  id: number
  form?: string | null
  purpose?: string[] | null
  features?: string[] | null
  categories?: (number | { id: number })[] | null
  priceInUAH?: number | null
  compareAtPriceInUAH?: number | null
  ratingAvg?: number | null
  enableVariants?: boolean | null
  inventory?: number | null
}

type Drizzle = { all: (q: unknown) => Promise<Record<string, unknown>[]> }

/**
 * The scope's products straight from SQLite: four plain queries, ~30 ms at 10k products where the Local API took
 * ~2 s (it reads every array of the product and walks the whole field tree per row; scale test 2026-12-09). Only
 * the published copy (the main table holds it; drafts live in versions) and not in the trash, as
 * `find({ draft: false })`. The ratings follow the reviews app as the field hook does. null = use the Local API
 * (a search, another database, or a query that failed after a schema change).
 */
export async function scopeFromSql(
  payload: Payload,
  categoryId: number | null | undefined,
  q?: string,
): Promise<ScopeDoc[] | null> {
  if (q || (payload.db as { name?: string }).name !== 'sqlite') return null
  const db = (payload.db as unknown as { drizzle: Drizzle }).drizzle
  const inCat =
    categoryId !== undefined
      ? sql` and p.id in (select parent_id from products_rels where path = 'categories' and categories_id = ${categoryId ?? -1})`
      : sql``
  const scope = sql`select p.id from products p where p._status = 'published' and p.deleted_at is null${inCat}`
  try {
    const [rows, purposes, features, cats] = await Promise.all([
      db.all(
        sql`select p.id, p.form, p.price_in_u_a_h as price, p.compare_at_price_in_u_a_h as old, p.rating_avg as rating, p.enable_variants as variants, p.inventory from products p where p._status = 'published' and p.deleted_at is null${inCat} order by p.id`,
      ),
      db.all(
        sql`select parent_id as id, value from products_purpose where parent_id in (${scope}) order by parent_id, "order"`,
      ),
      db.all(
        sql`select parent_id as id, value from products_features where parent_id in (${scope}) order by parent_id, "order"`,
      ),
      db.all(
        sql`select parent_id as id, categories_id as cat from products_rels where path = 'categories' and categories_id is not null and parent_id in (${scope}) order by parent_id, "order"`,
      ),
    ])
    const group = (list: Record<string, unknown>[], key: string) => {
      const m = new Map<number, unknown[]>()
      for (const r of list) m.set(r.id as number, [...(m.get(r.id as number) ?? []), r[key]])
      return m
    }
    const [pu, fe, ca] = [group(purposes, 'value'), group(features, 'value'), group(cats, 'cat')]
    const ratings = featureOn('reviews')
    return rows.map((r) => ({
      id: r.id as number,
      form: (r.form as string | null) ?? null,
      purpose: (pu.get(r.id as number) ?? []) as string[],
      features: (fe.get(r.id as number) ?? []) as string[],
      categories: (ca.get(r.id as number) ?? []) as number[],
      priceInUAH: (r.price as number | null) ?? null,
      compareAtPriceInUAH: (r.old as number | null) ?? null,
      ratingAvg: ratings ? ((r.rating as number | null) ?? null) : null,
      enableVariants: Boolean(r.variants),
      inventory: (r.inventory as number | null) ?? null,
    }))
  } catch (e) {
    payload.logger.warn({
      msg: 'catalogue scope: the SQL read failed, using the Local API',
      err: e,
    })
    return null
  }
}

/** The same through the Local API (search pages, Postgres, or when the SQL read fails). */
export async function scopeFromApi(
  payload: Payload,
  categoryId: number | null | undefined,
  q?: string,
): Promise<ScopeDoc[]> {
  const { docs } = await payload.find({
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
  })
  return docs as ScopeDoc[]
}

export async function catalogScope(
  payload: Payload,
  categoryId: number | null | undefined,
  q?: string,
): Promise<CatalogScope> {
  const [docs, tree] = await Promise.all([
    scopeFromSql(payload, categoryId, q).then(
      async (fast) => fast ?? (await scopeFromApi(payload, categoryId, q)),
    ),
    getCategoryTree(),
  ])
  const brandSlugById = new Map(tree.brands.map((b) => [b.id, b.slug]))
  // Colours, sizes… of the products' variants in stock; a type only one product has is no filter
  const variants = await variantFacets(
    payload,
    docs.filter((p) => p.enableVariants).map((p) => p.id),
  )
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

/** catalogScope kept for SCOPE_TTL per category / search: the catalogue pages and the facets endpoint share it. */
export function keptScope(
  payload: Payload,
  categoryId: number | null | undefined,
  q?: string,
): Promise<CatalogScope> {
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
