// /bundle/<slug> — «Збери свій набір»: the builder from the «Набори-конструктори» global and its allowed products
// (lib/bundles.server: list + category, published, without variants) with photos, prices, stock, a short text (the SEO
// description, for the quick view) and the category tabs (the shop's categories with 2+ of them), handed to the client
// builder (components/bundles/BundleBuilder; ?edit=<n> opens a set from the cart for editing), with the «Зробити
// подарунком» offer (bundleGift: packaging products and the card) when it is on. A missing or switched-off builder is a 404. Payload Local API.
import configPromise from '@payload-config'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { PageHeaderBand } from '@/blocks/PageHeader/Component'
import { BundleBuilder, type BundleProduct, type BundleTab } from '@/components/bundles/BundleBuilder'
import { bundleDefs, bundleGift } from '@/lib/bundles.server'
import type { Media } from '@/payload-types'
import { getCachedGlobal } from '@/utilities/getGlobals'

type Args = { params: Promise<{ slug: string }>; searchParams?: Promise<{ edit?: string }> }

async function load(slug: string) {
  const payload = await getPayload({ config: configPromise })
  const def = (await bundleDefs(payload)).find((d) => d.slug === slug)
  if (!def) return null
  const g = await getCachedGlobal('bundles', 0)()
  const text = (g.builders ?? []).find((b) => b.slug === slug)?.text ?? ''
  const { docs } = await payload.find({
    collection: 'products',
    where: { id: { in: def.productIds } },
    pagination: false,
    depth: 0,
    overrideAccess: false,
    select: { title: true, slug: true, gallery: true, priceInUAH: true, compareAtPriceInUAH: true, ratingAvg: true, inventory: true, categories: true, meta: { description: true } },
  })
  const ids = docs.map((p) => {
    const i = p.gallery?.[0]?.image
    return typeof i === 'object' ? i?.id : i
  })
  const { docs: media } = await payload.find({ collection: 'media', where: { id: { in: ids.filter(Boolean) as number[] } }, pagination: false, depth: 0, select: { url: true, filename: true } })
  const urlOf = new Map(media.map((m) => [m.id, (m as Media).url ?? null]))
  const catIds = (p: (typeof docs)[number]) => (p.categories ?? []).map((c) => (typeof c === 'object' ? c.id : c))
  const products: BundleProduct[] = docs.map((p, i) => ({
    id: p.id,
    title: p.title,
    slug: p.slug ?? '',
    image: ids[i] ? (urlOf.get(ids[i] as number) ?? null) : null,
    price: p.priceInUAH ?? 0,
    rating: p.ratingAvg ?? 0,
    inStock: (p.inventory ?? 0) > 0,
    text: p.meta?.description ?? '',
    categories: catIds(p),
  }))
  // Tabs: the shop's own categories (not sections, brands or collections) holding 2+ of the products but not all
  const counts = new Map<number, number>()
  for (const p of products) for (const c of p.categories) counts.set(c, (counts.get(c) ?? 0) + 1)
  const candidates = [...counts].filter(([, n]) => n >= 2 && n < products.length).map(([id]) => id)
  const { docs: cats } = candidates.length
    ? await payload.find({ collection: 'categories', where: { and: [{ id: { in: candidates } }, { kind: { equals: 'category' } }] }, pagination: false, depth: 0, select: { title: true, sortOrder: true } })
    : { docs: [] }
  const tabs: BundleTab[] = cats
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((c) => ({ id: c.id, title: c.title, count: counts.get(c.id) ?? 0 }))
  return { def, text, products, tabs: tabs.length >= 2 ? tabs.slice(0, 8) : [], gift: await bundleGift(payload) }
}

export default async function BundlePage({ params, searchParams }: Args) {
  const { slug } = await params
  // ?edit=<n>: the cart's «Змінити» — the builder changes that set instead of adding another
  const raw = (await searchParams)?.edit
  const edit = raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : null
  const data = await load(slug)
  if (!data) notFound()
  return (
    <>
      <div className="sec sec--flush" data-section="page-header">
        <PageHeaderBand crumbs={[{ label: 'Набори', href: '/catalog/nabori-ta-programi' }]} heading={data.def.title} text={data.text} />
      </div>
      {/* A short gap under the header band, so the set panel and its button start on the first screen */}
      <div className="sec pt-6! md:pt-8!">
        <div className="container">
          <BundleBuilder def={data.def} edit={edit} gift={data.gift} key={edit ?? 'new'} products={data.products} tabs={data.tabs} />
        </div>
      </div>
    </>
  )
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params
  const g = await getCachedGlobal('bundles', 0)()
  const b = (g.builders ?? []).find((x) => x.slug === slug)
  return { title: b?.title ?? 'Збери свій набір', description: b?.text ?? 'Складіть свій набір — і отримайте знижку, що росте з кожним товаром.' }
}
