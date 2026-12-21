// «Переїзд»: what the shop already has, for lib/migration/import.server — products by the old shop's id (importKey),
// SKU and exact title; categories and brands by importKey and name path; the source's category nodes; a free address
// for a new record; an old address → a 301 redirect («Переадресації», products by reference). Payload Local API.
import type { Payload } from 'payload'

import { slugify } from '@/lib/slug'

import type { Catalogue, SourceProduct } from './source'

export const norm = (s?: string | null) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[\s ]+/g, ' ')
    .replace(/[«»"'’ʼ]/g, '')
    .trim()
export const MAX_PHOTOS = 8

/** A free address for a new record (the slug field fills itself only in the admin form). */
export async function freeSlug(
  payload: Payload,
  collection: 'products' | 'categories',
  title: string,
) {
  const base = slugify(title) || collection.slice(0, -1)
  for (let n = 1; n < 200; n++) {
    const slug = n === 1 ? base : `${base}-${n}`
    const { totalDocs } = await payload.count({
      collection,
      where: { slug: { equals: slug } },
      overrideAccess: true,
      draft: true,
    } as never)
    if (!totalDocs) return slug
  }
  return `${base}-${Date.now().toString(36)}`
}

export type Existing = {
  byKey: Map<string, number>
  bySku: Map<string, number>
  byTitle: Map<string, number>
  withPhotos: Set<number>
}

export async function existingProducts(payload: Payload): Promise<Existing> {
  // Both the saved documents and their latest drafts: either may be the only copy a product has
  const read = (draft: boolean) =>
    payload
      .find({
        collection: 'products',
        pagination: false,
        depth: 0,
        draft,
        overrideAccess: true,
        select: { title: true, sku: true, importKey: true, gallery: true },
      })
      .then((r) => r.docs)
  const docs = [...(await read(false)), ...(await read(true))]
  const e: Existing = {
    byKey: new Map(),
    bySku: new Map(),
    byTitle: new Map(),
    withPhotos: new Set(),
  }
  for (const d of docs as {
    id: number
    title: string
    sku?: string | null
    importKey?: string | null
    gallery?: unknown[] | null
  }[]) {
    if (d.importKey) e.byKey.set(d.importKey, d.id)
    if (d.sku) e.bySku.set(norm(d.sku), d.id)
    e.byTitle.set(norm(d.title), d.id)
    if (d.gallery?.length) e.withPhotos.add(d.id)
  }
  return e
}

export const matchOf = (e: Existing, p: SourceProduct) =>
  e.byKey.get(p.key) ??
  (p.sku ? e.bySku.get(norm(p.sku)) : undefined) ??
  e.byTitle.get(norm(p.title))

export type CatIndex = {
  byKey: Map<string, number>
  byTitle: Map<string, { id: number; kind?: string | null }>
}
export async function existingCategories(payload: Payload): Promise<CatIndex> {
  const { docs } = await payload.find({
    collection: 'categories',
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { title: true, importKey: true, kind: true },
  })
  const idx: CatIndex = { byKey: new Map(), byTitle: new Map() }
  for (const c of docs as {
    id: number
    title: string
    importKey?: string | null
    kind?: string | null
  }[]) {
    if (c.importKey) idx.byKey.set(c.importKey, c.id)
    if (!idx.byTitle.has(norm(c.title))) idx.byTitle.set(norm(c.title), { id: c.id, kind: c.kind })
  }
  return idx
}

/** The categories the catalogue uses, as keys with a title and a parent key (YML tree or name paths). */
export function categoryNodes(cat: Catalogue) {
  const nodes = new Map<string, { title: string; parent: string | null; url?: string | null }>()
  if (cat.categories.length) {
    for (const c of cat.categories)
      nodes.set(`yml:${c.key}`, {
        title: c.title,
        parent: c.parentKey ? `yml:${c.parentKey}` : null,
        url: c.url,
      })
  }
  for (const p of cat.products) {
    const path = p.categoryPath ?? []
    path.forEach((title, i) => {
      const key = `path:${path
        .slice(0, i + 1)
        .map(norm)
        .join('/')}`
      if (!nodes.has(key))
        nodes.set(key, { title, parent: i ? `path:${path.slice(0, i).map(norm).join('/')}` : null })
    })
  }
  return nodes
}
export const productCategoryKey = (p: SourceProduct) =>
  p.categoryKey
    ? `yml:${p.categoryKey}`
    : p.categoryPath?.length
      ? `path:${p.categoryPath.map(norm).join('/')}`
      : null

export const pathOf = (u: string) => {
  try {
    const url = new URL(u, 'http://x')
    return url.pathname.replace(/\/+$/, '') || '/'
  } catch {
    return ''
  }
}

/** One 301 from an old address; skipped when that address already has one or is our own page. */
export async function addRedirect(
  payload: Payload,
  from: string,
  to: { product?: number; url?: string },
) {
  // The same address as the page itself (a shop moving between two of our installs) needs nothing; /next/redirects
  // also drops a product redirect that points at its own address
  if (to.url && to.url === from) return false
  const { totalDocs } = await payload.count({
    collection: 'redirects',
    where: { from: { equals: from } },
    overrideAccess: true,
  })
  if (totalDocs) return false
  await payload.create({
    collection: 'redirects',
    overrideAccess: true,
    data: to.product
      ? {
          from,
          type: '301',
          to: { type: 'reference', reference: { relationTo: 'products', value: to.product } },
        }
      : { from, type: '301', to: { type: 'custom', url: to.url } },
  })
  return true
}
