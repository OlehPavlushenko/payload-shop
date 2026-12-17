// The products list in the admin (components/admin/ProductsList) as queries: tabs with counts — Усі, В наявності,
// Закінчуються (1…LOW_STOCK pieces, lib/stock), Немає в наявності, Чернетки, Без фото — and a search by name or SKU
// (the product's or a variant's). A variant product's stock is the sum of its published variants. The stock tabs hold
// published products only (what buyers see; the same rule as the admin home's «Закінчуються»).
// Ids that Payload's `where` can't express (variant sums, products without photos) come from one SQL query on
// SQLite (lib/db/sqlite.server) with the Local API as the fallback; then every tab is a plain Payload condition, so
// counts and pages are payload.count / find (never every product read). loadProductRows turns one page into table rows
// (main photo, brand, variants, «є неопубліковані зміни») with one query per kind. productFilters lists the brands
// and categories for the «Бренд» / «Категорія» filters (the products' `categories`, by the category's kind).
// A product not on the site yet is read from its main row: lib/drafts.server copies its latest draft there.
// Uses the Payload Local API.
import { sql } from '@payloadcms/db-sqlite'
import type { Payload, Where } from 'payload'

import { sqliteOf } from '@/lib/db/sqlite.server'
import { LOW_STOCK } from '@/lib/stock'
import type { Product } from '@/payload-types'

import type { ProductRow } from './types'

export type { ProductRow }

export type ProductTab = { key: string; label: string }

export const PRODUCT_TABS: ProductTab[] = [
  { key: 'all', label: 'Усі' },
  { key: 'instock', label: 'В наявності' },
  { key: 'low', label: 'Закінчуються' },
  { key: 'out', label: 'Немає в наявності' },
  { key: 'drafts', label: 'Чернетки' },
  { key: 'nophoto', label: 'Без фото' },
]

export const findProductTab = (key?: string | null) =>
  PRODUCT_TABS.find((t) => t.key === key) ?? PRODUCT_TABS[0]

/** Published variants' stock by product id (variant products only; a product without one is missing = 0). */
export async function variantStock(
  payload: Payload,
): Promise<Map<number, { stock: number; count: number }>> {
  const db = sqliteOf(payload)
  if (db) {
    const rows = await db.all<{ p: number; s: number; n: number }>(sql`
      select v.product_id as p, coalesce(sum(v.inventory), 0) as s, count(*) as n
      from variants v
      where v._status = 'published' and v.deleted_at is null and v.product_id is not null
      group by v.product_id`)
    return new Map(rows.map((r) => [Number(r.p), { stock: Number(r.s), count: Number(r.n) }]))
  }
  // Postgres (no SQL written yet): variants are few next to products; read only the two fields
  const { docs } = await payload.find({
    collection: 'variants',
    where: { _status: { equals: 'published' } },
    limit: 20000,
    depth: 0,
    overrideAccess: true,
    select: { product: true, inventory: true },
  })
  const map = new Map<number, { stock: number; count: number }>()
  for (const v of docs) {
    const id = typeof v.product === 'object' ? v.product?.id : v.product
    if (!id) continue
    const m = map.get(id) ?? { stock: 0, count: 0 }
    m.stock += v.inventory ?? 0
    m.count++
    map.set(id, m)
  }
  return map
}

/** «Без фото» as a condition: ids from SQL on SQLite, Payload's array query elsewhere. */
async function noPhotoWhere(payload: Payload): Promise<Where> {
  const db = sqliteOf(payload)
  if (!db) return { 'gallery.image': { exists: false } }
  const rows = await db.all<{ id: number }>(sql`
    select p.id as id from products p
    where p.deleted_at is null
      and not exists (select 1 from products_gallery g where g._parent_id = p.id and g.image_id is not null)`)
  return { id: { in: rows.length ? rows.map((r) => Number(r.id)) : [-1] } }
}

// `in: []` is valid for Payload, a sentinel keeps the SQL obvious
const idsIn = (ids: number[]): Where => ({ id: { in: ids.length ? ids : [-1] } })
const simple: Where = { enableVariants: { not_equals: true } }
const variant: Where = { enableVariants: { equals: true } }
const published: Where = { _status: { equals: 'published' } }

/** SQLite's LIKE ignores case for Latin letters only: «хлор» must find «Хлорофіл» too. */
const caseForms = (q: string) => {
  const low = q.toLowerCase()
  return [...new Set([q, low, low.charAt(0).toUpperCase() + low.slice(1), q.toUpperCase()])]
}

/** The search box: name or SKU, a variant's SKU too (null = no search). */
async function searchWhere(payload: Payload, q: string): Promise<Where | null> {
  if (!q) return null
  const forms = caseForms(q)
  const { docs } = await payload.find({
    collection: 'variants',
    where: { or: forms.map((f) => ({ sku: { like: f } })) },
    limit: 100,
    depth: 0,
    overrideAccess: true,
    select: { product: true },
  })
  const byVariant = [
    ...new Set(
      docs
        .map((v) => (typeof v.product === 'object' ? v.product?.id : v.product))
        .filter((id): id is number => !!id),
    ),
  ]
  return {
    or: [
      ...forms.flatMap((f): Where[] => [{ title: { like: f } }, { sku: { like: f } }]),
      ...(byVariant.length ? [idsIn(byVariant)] : []),
    ],
  }
}

export type FilterOption = { id: number; label: string; group?: string }
export type ProductFilterOptions = { brands: FilterOption[]; categories: FilterOption[] }

/** The filters' choices: brands; categories grouped by section (the section itself first, «Усе в розділі»), then
 * categories without a section and «Добірки» (`group` = the select's optgroup: a short label fits a phone). */
export async function productFilters(payload: Payload): Promise<ProductFilterOptions> {
  const { docs } = await payload.find({
    collection: 'categories',
    limit: 1000,
    depth: 0,
    pagination: false,
    overrideAccess: true,
    sort: 'title',
    select: { title: true, kind: true, parent: true },
  })
  const kindOf = (c: (typeof docs)[number]) => c.kind ?? 'category'
  const byTitle = (a: { title?: string | null }, b: { title?: string | null }) =>
    (a.title ?? '').localeCompare(b.title ?? '', 'uk')
  const brands = docs
    .filter((c) => kindOf(c) === 'brand')
    .map((c) => ({ id: c.id, label: c.title ?? '' }))
  const sections = docs.filter((c) => kindOf(c) === 'section').sort(byTitle)
  const cats = docs.filter((c) => kindOf(c) === 'category').sort(byTitle)
  const sectionIds = new Set(sections.map((c) => c.id))
  const grouped = sections.flatMap((sec) => {
    const group = sec.title ?? ''
    return [
      { id: sec.id, label: `Усе в розділі «${group}»`, group },
      ...cats
        .filter((c) => idOf(c.parent) === sec.id)
        .map((c) => ({ id: c.id, label: c.title ?? '', group })),
    ]
  })
  const loose = cats
    .filter((c) => !sectionIds.has(idOf(c.parent) as number))
    .map((c) => ({ id: c.id, label: c.title ?? '', group: 'Інші категорії' }))
  const picks = docs
    .filter((c) => kindOf(c) === 'collection')
    .sort(byTitle)
    .map((c) => ({ id: c.id, label: c.title ?? '', group: 'Добірки' }))
  return { brands, categories: [...grouped, ...loose, ...picks] }
}

/** Products in a category (a section also counts its categories): ids from SQL on SQLite, the Local API elsewhere.
 * Two filters can't both be `categories in […]`: the adapter puts them on the same relation row (always empty). */
async function inCategoryIds(payload: Payload, id: number): Promise<number[]> {
  const children = await payload.find({
    collection: 'categories',
    where: { parent: { equals: id } },
    limit: 500,
    depth: 0,
    pagination: false,
    overrideAccess: true,
    select: {},
  })
  const cats = [id, ...children.docs.map((c) => c.id)]
  const db = sqliteOf(payload)
  if (db) {
    const rows = await db.all<{ id: number }>(sql`
      select distinct r.parent_id as id from products_rels r
      where r.path = 'categories' and r.categories_id in (${sql.join(
        cats.map((c) => sql`${c}`),
        sql`, `,
      )})`)
    return rows.map((r) => Number(r.id))
  }
  const { docs } = await payload.find({
    collection: 'products',
    where: { categories: { in: cats } },
    limit: 0,
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: {},
  })
  return docs.map((d) => d.id)
}

/** The list's conditions for one search: `where(tab)` for any tab, plus the variant stock map it used.
 * `brand` / `category` are category ids (the filters); both narrow every tab and its count. */
export async function productListQuery(
  payload: Payload,
  q: string,
  filters: { brand?: number | null; category?: number | null } = {},
) {
  const picked = [filters.brand, filters.category].filter((id): id is number => !!id)
  const [stock, noPhoto, search, ...inCats] = await Promise.all([
    variantStock(payload),
    noPhotoWhere(payload),
    searchWhere(payload, q),
    ...picked.map((id) => inCategoryIds(payload, id)),
  ])
  const inStock: number[] = []
  const low: number[] = []
  for (const [id, s] of stock) {
    if (s.stock > 0) inStock.push(id)
    if (s.stock > 0 && s.stock <= LOW_STOCK) low.push(id)
  }
  const tabs: Record<string, Where | null> = {
    all: null,
    instock: {
      and: [
        published,
        {
          or: [
            { and: [simple, { inventory: { greater_than: 0 } }] },
            { and: [variant, idsIn(inStock)] },
          ],
        },
      ],
    },
    low: {
      and: [
        published,
        {
          or: [
            {
              and: [
                simple,
                { inventory: { greater_than: 0 } },
                { inventory: { less_than_equal: LOW_STOCK } },
              ],
            },
            { and: [variant, idsIn(low)] },
          ],
        },
      ],
    },
    out: {
      and: [
        published,
        {
          or: [
            {
              and: [
                simple,
                {
                  or: [{ inventory: { less_than_equal: 0 } }, { inventory: { exists: false } }],
                },
              ],
            },
            { and: [variant, { id: { not_in: inStock.length ? inStock : [-1] } }] },
          ],
        },
      ],
    },
    drafts: { _status: { equals: 'draft' } },
    nophoto: noPhoto,
  }
  const byCategory = inCats.map((ids) => idsIn(ids))
  const where = (tab: ProductTab): Where => ({
    and: [tabs[tab.key] ?? null, search, ...byCategory].filter(Boolean) as Where[],
  })
  return { where, stock }
}

const idOf = (v: unknown) =>
  v && typeof v === 'object' ? (v as { id?: number }).id : (v as number | undefined)

type ListDoc = Pick<
  Product,
  | 'id'
  | 'title'
  | 'sku'
  | 'priceInUAH'
  | 'compareAtPriceInUAH'
  | 'inventory'
  | 'enableVariants'
  | '_status'
  | 'updatedAt'
  | 'gallery'
  | 'categories'
>

/** One page of the list as rows: brands, main photos and pending drafts in one query each. */
export async function loadProductRows(
  payload: Payload,
  docs: ListDoc[],
  stock: Map<number, { stock: number; count: number }>,
): Promise<ProductRow[]> {
  const ids = docs.map((d) => d.id)
  const catIds = [
    ...new Set(docs.flatMap((d) => (d.categories ?? []).map(idOf)).filter((x): x is number => !!x)),
  ]
  const imageIds = [
    ...new Set(docs.map((d) => idOf(d.gallery?.[0]?.image)).filter((x): x is number => !!x)),
  ]
  const [brands, media, latest] = await Promise.all([
    catIds.length
      ? payload.find({
          collection: 'categories',
          where: { and: [{ id: { in: catIds } }, { kind: { equals: 'brand' } }] },
          limit: catIds.length,
          depth: 0,
          overrideAccess: true,
          select: { title: true },
        })
      : { docs: [] },
    imageIds.length
      ? payload.find({
          collection: 'media',
          where: { id: { in: imageIds } },
          limit: imageIds.length,
          depth: 0,
          overrideAccess: true,
          select: { url: true, filename: true },
        })
      : { docs: [] },
    // The latest version of each (a draft saved over the published one shows here as «draft»)
    ids.length
      ? payload.find({
          collection: 'products',
          where: { id: { in: ids } },
          draft: true,
          limit: ids.length,
          depth: 0,
          overrideAccess: true,
          select: { _status: true },
        })
      : { docs: [] },
  ])
  const brandOf = new Map(brands.docs.map((b) => [b.id, (b as { title?: string }).title ?? '']))
  const urlOf = new Map(
    media.docs.map((m) => {
      const doc = m as { id: number; url?: string | null; filename?: string | null }
      const u = doc.url || (doc.filename ? `/api/media/file/${doc.filename}` : '')
      return [doc.id, u.replace(/^https?:\/\/[^/]+/, '')]
    }),
  )
  const latestDraft = new Set(latest.docs.filter((d) => d._status === 'draft').map((d) => d.id))
  return docs.map((d) => {
    const v = d.enableVariants ? (stock.get(d.id) ?? { stock: 0, count: 0 }) : null
    const brand = (d.categories ?? [])
      .map(idOf)
      .map((id) => (id ? brandOf.get(id) : undefined))
      .find(Boolean)
    const img = idOf(d.gallery?.[0]?.image)
    const status = d._status === 'draft' ? 'draft' : 'published'
    return {
      id: d.id,
      title: d.title,
      sku: d.sku ?? '',
      brand: brand ?? '',
      photo: (img && urlOf.get(img)) || null,
      photos: d.gallery?.length ?? 0,
      price: d.priceInUAH ?? 0,
      compareAt: d.compareAtPriceInUAH ?? null,
      stock: v ? v.stock : (d.inventory ?? 0),
      variants: v ? v.count : 0,
      status,
      pending: status === 'published' && latestDraft.has(d.id),
      updatedAt: d.updatedAt,
    }
  })
}

/** Ids among `ids` whose latest version is a draft saved over a published product. */
export async function pendingDrafts(payload: Payload, ids: number[]): Promise<Set<number>> {
  if (!ids.length) return new Set()
  const [main, latest] = await Promise.all([
    payload.find({
      collection: 'products',
      where: { id: { in: ids } },
      limit: ids.length,
      depth: 0,
      overrideAccess: true,
      select: { _status: true },
    }),
    payload.find({
      collection: 'products',
      where: { id: { in: ids } },
      draft: true,
      limit: ids.length,
      depth: 0,
      overrideAccess: true,
      select: { _status: true },
    }),
  ])
  const live = new Set(main.docs.filter((d) => d._status === 'published').map((d) => d.id))
  return new Set(
    latest.docs.filter((d) => d._status === 'draft' && live.has(d.id)).map((d) => d.id),
  )
}
