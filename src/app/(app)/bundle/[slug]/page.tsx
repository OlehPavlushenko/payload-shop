// /bundle/<slug> — «Збери свій набір»: the builder from the «Набори-конструктори» global and its allowed products
// (lib/bundles.server: list + category, published, without variants) with photos and prices, handed to the client
// builder (components/bundles/BundleBuilder; ?edit=<n> opens a set from the cart for editing). A missing or switched-off builder is a 404. Payload Local API.
import configPromise from '@payload-config'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { PageHeaderBand } from '@/blocks/PageHeader/Component'
import { BundleBuilder, type BundleProduct } from '@/components/bundles/BundleBuilder'
import { bundleDefs } from '@/lib/bundles.server'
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
    select: { title: true, slug: true, gallery: true, priceInUAH: true, compareAtPriceInUAH: true, ratingAvg: true },
  })
  const ids = docs.map((p) => {
    const i = p.gallery?.[0]?.image
    return typeof i === 'object' ? i?.id : i
  })
  const { docs: media } = await payload.find({ collection: 'media', where: { id: { in: ids.filter(Boolean) as number[] } }, pagination: false, depth: 0, select: { url: true, filename: true } })
  const urlOf = new Map(media.map((m) => [m.id, (m as Media).url ?? null]))
  const products: BundleProduct[] = docs.map((p, i) => ({
    id: p.id,
    title: p.title,
    slug: p.slug ?? '',
    image: ids[i] ? (urlOf.get(ids[i] as number) ?? null) : null,
    price: p.priceInUAH ?? 0,
    rating: p.ratingAvg ?? 0,
  }))
  return { def, text, products }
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
      <div className="sec">
        <div className="container">
          <BundleBuilder def={data.def} edit={edit} key={edit ?? 'new'} products={data.products} />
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
