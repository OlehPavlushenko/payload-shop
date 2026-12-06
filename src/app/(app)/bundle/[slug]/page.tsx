// /bundle/<slug> — «Збери свій набір»: the builder from the «Набори-конструктори» global and its allowed products
// (lib/bundles.server: list + category, published, without variants) with photos, prices, stock, a short text (the SEO
// description, for the quick view) and the category tabs (the shop's categories with 2+ of them), handed to the client
// builder (components/bundles/BundleBuilder; ?edit=<n> opens a set from the cart for editing); «← Усі набори» leads to /bundle,
// tabs switch to the other builders (their «Коротка назва»), with the «Зробити
// подарунком» offer (bundleGift: packaging products and the card) when it is on. A compact header band of its own (no PageHeaderBand: the panel must start on the first screen). A
// missing or switched-off builder is a 404. Payload Local API.
import configPromise from '@payload-config'
import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

import { Accent } from '@/components/Accent'
import { BundleBuilder, type BundleProduct, type BundleTab } from '@/components/bundles/BundleBuilder'
import { bundleDefs, bundleGift } from '@/lib/bundles.server'
import type { Media } from '@/payload-types'
import { cn } from '@/utilities/cn'
import { getCachedGlobal } from '@/utilities/getGlobals'

type Args = { params: Promise<{ slug: string }>; searchParams?: Promise<{ edit?: string }> }

async function load(slug: string) {
  const payload = await getPayload({ config: configPromise })
  const def = (await bundleDefs(payload)).find((d) => d.slug === slug)
  if (!def) return null
  const g = await getCachedGlobal('bundles', 0)()
  const text = (g.builders ?? []).find((b) => b.slug === slug)?.text ?? ''
  // The other builders as chips (short names) to switch between sets
  const all = await bundleDefs(payload)
  const chips =
    all.length > 1
      ? all.map((d) => ({ label: (g.builders ?? []).find((b) => b.slug === d.slug)?.short || d.title, url: `/bundle/${d.slug}`, current: d.slug === slug }))
      : null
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
  return { def, text, chips, products, tabs: tabs.length >= 2 ? tabs.slice(0, 8) : [], gift: await bundleGift(payload) }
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
      {/* A compact band (the set panel and its button start on the first screen): «← Усі набори», the title, the
          text, and the switch between builders as underlined tabs (unlike the category pills of the builder) */}
      <div className="sec sec--flush" data-section="page-header">
        <section className="bg-secondary">
          <div className="container grid gap-2 pt-5 lg:pt-7">
            <Link className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-heading" href="/bundle">
              <ArrowLeft aria-hidden className="size-4" /> Усі набори
            </Link>
            <h1 className="text-[30px] leading-[1.1] text-heading min-[1050px]:text-[40px]">
              <Accent text={data.def.title} />
            </h1>
            {data.text && <p className="line-clamp-3 max-w-[720px] text-base leading-6 text-muted-foreground lg:line-clamp-2">{data.text}</p>}
            {data.chips ? (
              <nav aria-label="Інші набори" className="-mx-[clamp(1rem,4vw,3rem)] mt-2 overflow-x-auto px-[clamp(1rem,4vw,3rem)] [scrollbar-width:none]">
                <ul className="flex gap-6">
                  {data.chips.map((c) => (
                    <li className="shrink-0" key={c.url}>
                      <Link
                        aria-current={c.current ? 'page' : undefined}
                        className={cn(
                          'block border-b-2 pt-1 pb-3 text-[15px] font-medium whitespace-nowrap transition-colors',
                          c.current ? 'border-heading text-heading' : 'border-transparent text-muted-foreground hover:text-heading',
                        )}
                        href={c.url}
                      >
                        {c.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ) : (
              <div className="h-4" />
            )}
          </div>
        </section>
      </div>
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
