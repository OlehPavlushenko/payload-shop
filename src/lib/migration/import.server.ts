// «Переїзд», steps 2–3: what an import of the old shop's catalogue (./read.server) would do — planImport(), the
// report the owner reads before pressing «Перенести» — and doing it — runImport(), in the background with progress.
// Re-runnable: products and categories keep the old shop's id in `importKey`, so a second run updates prices, stock
// and texts instead of making copies (photos are downloaded only for products that have none). A product that
// already exists by SKU or exact title is updated, not duplicated. Categories: the source's tree (YML) or the path
// of names (tables); brands from the vendor (category kind «brand»). Variants through the variants table's own
// save (collections/Products/variantsEndpoint saveVariantMatrix). Old product / category addresses → 301 redirects
// («Переадресації»), the product ones by reference so they follow a later slug change. Photos via
// lib/suppliers/create.server (public URLs only, JPEG ≤ 1600 px). Uses the Payload Local API. Server only.
import type { Payload } from 'payload'

import { saveVariantMatrix } from '@/collections/Products/variantsEndpoint'
import { categoryPath } from '@/lib/categoryPath'
import { optimizeDb } from '@/lib/db/optimize.server'
import { slugify } from '@/lib/slug'
import { photo, richText } from '@/lib/suppliers/create.server'
import { assertPublicUrl } from '@/lib/suppliers/sync.server'

import { kindLabel, type Catalogue, type SourceProduct } from './read.server'

const norm = (s?: string | null) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[\s ]+/g, ' ')
    .replace(/[«»"'’ʼ]/g, '')
    .trim()
const MAX_PHOTOS = 8

/** A free address for a new record (the slug field fills itself only in the admin form). */
async function freeSlug(payload: Payload, collection: 'products' | 'categories', title: string) {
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

export type ImportReport = {
  source: string
  shop: string | null
  products: number
  withVariants: number
  variants: number
  create: number
  update: number
  categories: { total: number; create: number }
  brands: { total: number; create: number }
  photos: number
  redirects: number
  noPrice: string[]
  noPhoto: number
  warnings: string[]
  sample: {
    title: string
    price: number | null
    options: string
    photos: number
    category: string | null
  }[]
}

type Existing = {
  byKey: Map<string, number>
  bySku: Map<string, number>
  byTitle: Map<string, number>
  withPhotos: Set<number>
}

async function existingProducts(payload: Payload): Promise<Existing> {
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

const matchOf = (e: Existing, p: SourceProduct) =>
  e.byKey.get(p.key) ??
  (p.sku ? e.bySku.get(norm(p.sku)) : undefined) ??
  e.byTitle.get(norm(p.title))

type CatIndex = {
  byKey: Map<string, number>
  byTitle: Map<string, { id: number; kind?: string | null }>
}
async function existingCategories(payload: Payload): Promise<CatIndex> {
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
function categoryNodes(cat: Catalogue) {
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
const productCategoryKey = (p: SourceProduct) =>
  p.categoryKey
    ? `yml:${p.categoryKey}`
    : p.categoryPath?.length
      ? `path:${p.categoryPath.map(norm).join('/')}`
      : null

const pathOf = (u: string) => {
  try {
    const url = new URL(u, 'http://x')
    return url.pathname.replace(/\/+$/, '') || '/'
  } catch {
    return ''
  }
}

/** What «Перенести» would do — read only. */
export async function planImport(payload: Payload, cat: Catalogue): Promise<ImportReport> {
  const [e, cats] = await Promise.all([existingProducts(payload), existingCategories(payload)])
  const nodes = categoryNodes(cat)
  const used = new Set(cat.products.map(productCategoryKey).filter(Boolean) as string[])
  // A used category brings its parents along
  for (const k of [...used])
    for (let p = nodes.get(k)?.parent; p; p = nodes.get(p)?.parent ?? null) used.add(p)
  const catNew = [...used].filter(
    (k) => !cats.byKey.has(k) && !cats.byTitle.has(norm(nodes.get(k)?.title)),
  ).length
  const brands = [
    ...new Set(
      cat.products
        .map((p) => p.vendor)
        .filter((v): v is string => !!v)
        .map(norm),
    ),
  ]
  const titleOf = (k: string | null) => (k ? (nodes.get(k)?.title ?? null) : null)
  const update = cat.products.filter((p) => matchOf(e, p) != null).length
  return {
    source: kindLabel(cat.kind),
    shop: cat.shop ?? null,
    products: cat.products.length,
    withVariants: cat.products.filter((p) => p.variants.length).length,
    variants: cat.products.reduce((n, p) => n + p.variants.length, 0),
    create: cat.products.length - update,
    update,
    categories: { total: used.size, create: catNew },
    brands: { total: brands.length, create: brands.filter((b) => !cats.byTitle.has(b)).length },
    photos: cat.products.reduce((n, p) => n + Math.min(MAX_PHOTOS, p.pictures.length), 0),
    redirects:
      cat.products.reduce(
        (n, p) => n + new Set(p.urls.map(pathOf).filter((u) => u.length > 1)).size,
        0,
      ) + [...used].filter((k) => nodes.get(k)?.url).length,
    noPrice: cat.products
      .filter((p) => !p.price)
      .map((p) => p.title)
      .slice(0, 20),
    noPhoto: cat.products.filter((p) => !p.pictures.length).length,
    warnings: cat.warnings.slice(0, 20),
    sample: cat.products.slice(0, 6).map((p) => ({
      title: p.title,
      price: p.price,
      options: p.options.map((o) => `${o.name}: ${o.values.length}`).join(', '),
      photos: Math.min(MAX_PHOTOS, p.pictures.length),
      category: titleOf(productCategoryKey(p)),
    })),
  }
}

export type ImportProgress = {
  done: number
  total: number
  created: number
  updated: number
  failed: number
  photos: number
  redirects: number
  errors: string[]
  stage: string
}

/** Does the import. `onProgress` is called after every product (the page shows it). */
export async function runImport(
  payload: Payload,
  cat: Catalogue,
  opts: { publish: boolean; redirects: boolean; checkUrl?: (u: string) => Promise<URL> },
  onProgress: (p: ImportProgress) => void,
): Promise<ImportProgress> {
  const pr: ImportProgress = {
    done: 0,
    total: cat.products.length,
    created: 0,
    updated: 0,
    failed: 0,
    photos: 0,
    redirects: 0,
    errors: [],
    stage: 'Категорії',
  }
  const context = {
    disableRevalidate: true,
    changeSource: { kind: 'system', note: 'Переїзд з іншої платформи' },
  }
  onProgress(pr)

  // Categories, parents first
  const cats = await existingCategories(payload)
  const nodes = categoryNodes(cat)
  const catId = new Map<string, number>()
  const kindById = new Map<number, string | null | undefined>(
    [...cats.byTitle.values()].map((c) => [c.id, c.kind]),
  )
  const used = new Set(cat.products.map(productCategoryKey).filter(Boolean) as string[])
  for (const k of [...used])
    for (let p = nodes.get(k)?.parent; p; p = nodes.get(p)?.parent ?? null) used.add(p)
  const hasChildren = new Set(
    [...used].map((k) => nodes.get(k)?.parent).filter((p): p is string => !!p),
  )
  const rootOf = (key: string) => {
    let k = key
    for (let i = 0; i < 20 && nodes.get(k)?.parent && nodes.has(nodes.get(k)!.parent!); i++)
      k = nodes.get(k)!.parent!
    return k
  }
  const ensureCat = async (key: string): Promise<number | null> => {
    if (catId.has(key)) return catId.get(key)!
    const n = nodes.get(key)
    if (!n) return null
    // Our tree has two levels: a top category with children becomes a «Розділ», deeper ones hang on that section
    const root = rootOf(key)
    const isSection = root === key && hasChildren.has(key)
    const rootId = root !== key ? await ensureCat(root) : null
    // A category hangs only on a «Розділ»: when the root matched one of our categories of another kind by its title
    // (a plain category, a collection), the new one stays at the top instead of failing
    const parent = rootId && kindById.get(rootId) === 'section' ? rootId : null
    // Matching by title never takes a brand for a category
    const same = cats.byTitle.get(norm(n.title))
    let id = cats.byKey.get(key) ?? (same && same.kind !== 'brand' ? same.id : undefined)
    if (!id) {
      const kind = isSection ? 'section' : 'category'
      const doc = await payload.create({
        collection: 'categories',
        overrideAccess: true,
        context,
        data: {
          title: n.title,
          slug: await freeSlug(payload, 'categories', n.title),
          kind,
          importKey: key,
          ...(parent ? { parent } : {}),
        } as never,
      })
      id = doc.id
      if (!same) cats.byTitle.set(norm(n.title), { id, kind })
      kindById.set(id, kind)
    }
    catId.set(key, id)
    if (opts.redirects && n.url && pathOf(n.url).length > 1) {
      const c = await payload.findByID({
        collection: 'categories',
        id,
        depth: 0,
        overrideAccess: true,
      })
      if (await addRedirect(payload, pathOf(n.url), { url: categoryPath(c.slug, c.kind) }))
        pr.redirects++
    }
    return id
  }
  for (const k of used) {
    try {
      await ensureCat(k)
    } catch (e) {
      pr.errors.push(`Категорія «${nodes.get(k)?.title}»: ${(e as Error).message}`)
    }
  }
  const brandId = async (name: string) => {
    const hit = cats.byTitle.get(norm(name))
    if (hit) return hit.id
    const doc = await payload.create({
      collection: 'categories',
      overrideAccess: true,
      context,
      data: {
        title: name,
        slug: await freeSlug(payload, 'categories', name),
        kind: 'brand',
        importKey: `brand:${norm(name)}`,
      } as never,
    })
    cats.byTitle.set(norm(name), { id: doc.id, kind: 'brand' })
    return doc.id
  }

  pr.stage = 'Товари'
  const e = await existingProducts(payload)
  for (const p of cat.products) {
    try {
      const was = matchOf(e, p)
      const categories = [
        productCategoryKey(p) ? catId.get(productCategoryKey(p)!) : null,
        p.vendor ? await brandId(p.vendor) : null,
      ].filter((x): x is number => !!x)
      // Photos only for a product that has none yet (a re-run doesn't download them again)
      const gallery: { image: number }[] = []
      if (!was || !e.withPhotos.has(was)) {
        for (const url of p.pictures.slice(0, MAX_PHOTOS)) {
          const id = await photo(payload, url, p.title, opts.checkUrl ?? assertPublicUrl)
          if (id) gallery.push({ image: id })
        }
        pr.photos += gallery.length
      }
      const simple = !p.variants.length
      const data: Record<string, unknown> = {
        title: p.title,
        importKey: p.key,
        priceInUAHEnabled: true,
        priceInUAH: p.price ?? 0,
        ...(simple && {
          inventory: p.stock,
          compareAtPriceInUAH: p.oldPrice && p.price && p.oldPrice > p.price ? p.oldPrice : null,
        }),
        ...(p.sku && { sku: p.sku.slice(0, 64) }),
        ...(gallery.length && { gallery }),
        ...(categories.length && { categories: [...new Set(categories)] }),
        ...(p.params.length && {
          specs: p.params.slice(0, 40).map((x) => ({
            name: x.name.slice(0, 80),
            value: x.value.slice(0, 200),
            unit: x.unit,
          })),
        }),
      }
      let id: number
      let slug: string
      if (was) {
        const doc = await payload.update({
          collection: 'products',
          id: was,
          overrideAccess: true,
          context,
          draft: !opts.publish,
          data: data as never,
        })
        id = was
        slug = doc.slug
        pr.updated++
      } else {
        const description = await richText(payload, p.description)
        const doc = await payload.create({
          collection: 'products',
          overrideAccess: true,
          context,
          draft: !opts.publish,
          data: {
            ...data,
            slug: await freeSlug(payload, 'products', p.title),
            _status: opts.publish ? 'published' : 'draft',
            ...(description && { description }),
          } as never,
        })
        id = doc.id
        slug = doc.slug
        e.byKey.set(p.key, id)
        pr.created++
      }
      if (!simple) {
        await saveVariantMatrix(
          payload,
          id,
          p.options,
          p.variants.map((v) => ({
            values: v.values,
            price: v.price,
            compareAt: v.oldPrice && v.oldPrice > v.price ? v.oldPrice : null,
            inventory: v.stock,
            sku: v.sku ?? '',
            active: true,
          })),
        )
      }
      if (opts.redirects) {
        for (const from of new Set(
          p.urls.map(pathOf).filter((x) => x.length > 1 && x !== `/products/${slug}`),
        )) {
          if (await addRedirect(payload, from, { product: id })) pr.redirects++
        }
      }
    } catch (err) {
      pr.failed++
      if (pr.errors.length < 30) pr.errors.push(`«${p.title}»: ${(err as Error).message}`)
    }
    pr.done++
    onProgress(pr)
  }
  // Thousands of new rows: planner statistics now, not at the next restart (lib/db/optimize.server)
  await optimizeDb(payload, true)
  pr.stage = 'Готово'
  onProgress(pr)
  return pr
}

/** One 301 from an old address; skipped when that address already has one or is our own page. */
async function addRedirect(payload: Payload, from: string, to: { product?: number; url?: string }) {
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
