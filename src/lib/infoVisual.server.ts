// Data for the «range» info picture (components/InfoVisual): the first three top-menu sections (Categories kind
// «section», by sortOrder) with two of their products each (a product in two sections shows once) — the best rated, published, with a photo — plus how many
// products are on the site. Cached for an hour (a product change shows within it). Uses the Payload
// Local API, next/cache and lib/categoryPath. loadBrands(): the brands (Categories kind «brand», by sortOrder) with
// their logos, for the «brands» picture, cached the same way.
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import { categoryPath } from '@/lib/categoryPath'

export type RangeSection = {
  title: string
  href: string
  products: { title: string; image: string }[]
}
export type RangeData = { sections: RangeSection[]; total: number }

const idOf = (v: unknown) =>
  typeof v === 'number'
    ? v
    : v && typeof v === 'object' && 'id' in v
      ? Number((v as { id: number }).id)
      : null

async function load(): Promise<RangeData> {
  const payload = await getPayload({ config: configPromise })
  const cats = await payload.find({
    collection: 'categories',
    pagination: false,
    depth: 0,
    overrideAccess: true,
    sort: ['sortOrder', 'title'],
    select: { title: true, slug: true, kind: true, parent: true },
  })
  const sections = cats.docs.filter((c) => c.kind === 'section').slice(0, 3)
  const out: RangeSection[] = []
  // A product listed in two sections shows once (the first section takes it)
  const used = new Set<number>()
  for (const s of sections) {
    const ids = [s.id, ...cats.docs.filter((c) => idOf(c.parent) === s.id).map((c) => c.id)]
    const found = await payload.find({
      collection: 'products',
      where: { and: [{ _status: { equals: 'published' } }, { categories: { in: ids } }] },
      sort: ['-ratingCount', '-ratingAvg', 'title'],
      limit: 6,
      depth: 1,
      overrideAccess: true,
      select: { title: true, gallery: true },
    })
    const products = found.docs
      .filter((p) => !used.has(p.id))
      .map((p) => {
        const img = p.gallery?.[0]?.image
        const url = img && typeof img === 'object' ? img.url : null
        return url ? { id: p.id, title: p.title, image: url } : null
      })
      .filter((p): p is { id: number; title: string; image: string } => !!p)
      .slice(0, 2)
    products.forEach((p) => used.add(p.id))
    if (products.length)
      out.push({
        title: s.title,
        href: categoryPath(s.slug ?? '', 'section'),
        products: products.map(({ title, image }) => ({ title, image })),
      })
  }
  const total = (
    await payload.count({
      collection: 'products',
      where: { _status: { equals: 'published' } },
      overrideAccess: true,
    })
  ).totalDocs
  return { sections: out, total }
}

export const loadRange = unstable_cache(load, ['info-visual-range-2'], { revalidate: 3600 })

export type BrandLogo = { title: string; logo: string; href: string }

async function brands(): Promise<BrandLogo[]> {
  const payload = await getPayload({ config: configPromise })
  const found = await payload.find({
    collection: 'categories',
    where: { kind: { equals: 'brand' } },
    pagination: false,
    depth: 1,
    overrideAccess: true,
    sort: ['sortOrder', 'title'],
    select: { title: true, slug: true, image: true },
  })
  return found.docs
    .map((b) => {
      const url = b.image && typeof b.image === 'object' ? b.image.url : null
      return url ? { title: b.title, logo: url, href: categoryPath(b.slug ?? '', 'brand') } : null
    })
    .filter((b): b is BrandLogo => !!b)
    .slice(0, 8)
}

export const loadBrands = unstable_cache(brands, ['info-visual-brands'], { revalidate: 3600 })
