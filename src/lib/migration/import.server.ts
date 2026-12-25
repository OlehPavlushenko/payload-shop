// «Переїзд», steps 2–3: what an import of the old shop's catalogue (./read.server) would do — planImport(), the
// report the owner reads before pressing «Перенести» — and doing it — runImport(), in the background with progress.
// Re-runnable: products and categories keep the old shop's id in `importKey`, so a second run updates prices, stock
// and texts instead of making copies (photos are downloaded only for products that have none). A product that
// already exists by SKU or exact title is updated, not duplicated. Categories: the source's tree (YML) or the path
// of names (tables); brands from the vendor (category kind «brand»). Variants through the variants table's own
// save (collections/Products/variantsEndpoint saveVariantMatrix). Old product / category addresses → 301 redirects
// («Переадресації»), the product ones by reference so they follow a later slug change. Photos via
// lib/suppliers/create.server (public URLs only, JPEG ≤ 1600 px). What already exists, free addresses and redirects:
// ./existing.server. Uses the Payload Local API. Server only.
import type { Payload } from 'payload'

import { saveVariantMatrix } from '@/collections/Products/variantsEndpoint'
import { categoryPath } from '@/lib/categoryPath'
import { optimizeDb } from '@/lib/db/optimize.server'
import { photo, richText } from '@/lib/suppliers/create.server'
import { assertPublicUrl } from '@/lib/suppliers/sync.server'

import {
  addRedirect,
  categoryNodes,
  existingCategories,
  existingProducts,
  freeSlug,
  matchOf,
  MAX_PHOTOS,
  norm,
  pathOf,
  productCategoryKey,
} from './existing.server'
import { kindLabel, type Catalogue } from './read.server'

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

/** A search description of whole sentences, at most 160 characters. */
function snippet(raw: string | null) {
  const t = (raw ?? '').replace(/\s+/g, ' ').trim()
  if (t.length <= 160) return t || null
  const end = Math.max(...['. ', '! ', '? '].map((s) => t.lastIndexOf(s, 159)))
  return end > 60 ? t.slice(0, end + 1) : `${t.slice(0, t.lastIndexOf(' ', 158))}…`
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
        for (const [i, url] of p.pictures.slice(0, MAX_PHOTOS).entries()) {
          const name = p.slug ? `${p.slug}-${i + 1}` : undefined
          const id = await photo(payload, url, p.title, opts.checkUrl ?? assertPublicUrl, name)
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
          draft: !opts.publish || !!p.hidden,
          data: {
            ...data,
            slug: await freeSlug(payload, 'products', p.slug || p.title),
            _status: opts.publish && !p.hidden ? 'published' : 'draft',
            ...(p.seo && { meta: { ...p.seo, description: snippet(p.seo.description) } }),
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
