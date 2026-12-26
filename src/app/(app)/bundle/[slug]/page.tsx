// /bundle/<slug> — «Збери свій набір»: the builder from the «Набори-конструктори» global and its allowed products
// (lib/bundles.server: list + category, published; with variants when the builder takes them — their variants with
// price and stock, the product's price «від» the cheapest) with photos, prices, stock, a short text (the SEO
// description, for the quick view) and the category tabs (the shop's categories with 2+ of them), handed to the client
// builder (components/bundles/BundleBuilder; ?edit=<n> opens a set from the cart for editing); «← Усі набори» leads to /bundle,
// tabs switch to the other builders (their «Коротка назва»), with the «Зробити
// подарунком» offer (bundleGift: packaging products and the card) when it is on, the builder's «Готові набори» (bundlePresets,
// products on sale only) and its gift for a full set (def.gift, dropped when out of stock). A compact header band of its own (no PageHeaderBand: the panel must start on the first screen). A
// missing or switched-off builder is a 404. /bundle/together-<product id> (a «Купують разом» set) → its product page #together. Payload Local API.
import configPromise from '@payload-config'
import type { Metadata } from 'next'

import { staticPageMeta } from '@/lib/seo'
import { notFound, redirect } from 'next/navigation'
import { getPayload } from 'payload'
import React from 'react'

import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'

import { Accent } from '@/components/Accent'
import {
  BundleBuilder,
  type BundleProduct,
  type BundleTab,
  type BundleVariant,
} from '@/components/bundles/BundleBuilder'
import { bundleDefs, bundleGift, bundlePresets } from '@/lib/bundles.server'
import { saleLocked, TOGETHER_PREFIX } from '@/lib/together.server'
import type { Media } from '@/payload-types'
import { cn } from '@/utilities/cn'
import { getCachedGlobal } from '@/utilities/getGlobals'

type Args = { params: Promise<{ slug: string }>; searchParams?: Promise<{ edit?: string }> }

async function load(slug: string) {
  const payload = await getPayload({ config: configPromise })
  const [all, g] = await Promise.all([bundleDefs(payload), getCachedGlobal('bundles', 0)()])
  const def = all.find((d) => d.slug === slug)
  if (!def) return null
  const text = (g.builders ?? []).find((b) => b.slug === slug)?.text ?? ''
  // The other builders as chips (short names) to switch between sets
  const chips =
    all.length > 1
      ? all.map((d) => ({
          label: (g.builders ?? []).find((b) => b.slug === d.slug)?.short || d.title,
          url: `/bundle/${d.slug}`,
          current: d.slug === slug,
        }))
      : null
  const { docs } = await payload.find({
    collection: 'products',
    where: { id: { in: def.productIds } },
    pagination: false,
    depth: 0,
    overrideAccess: false,
    select: {
      title: true,
      slug: true,
      gallery: true,
      priceInUAH: true,
      compareAtPriceInUAH: true,
      ratingAvg: true,
      inventory: true,
      categories: true,
      enableVariants: true,
      meta: { description: true },
    },
  })
  const idOf = (x: unknown) =>
    (x && typeof x === 'object' ? (x as { id: number }).id : (x as number | null | undefined)) ??
    null
  const ids = docs.map((p) => idOf(p.gallery?.[0]?.image))
  const variantImages = docs.flatMap((p) =>
    p.enableVariants
      ? (p.gallery ?? []).filter((g) => g.variantOption).map((g) => idOf(g.image))
      : [],
  )
  // Variants of the products that have them (the builder takes such products only when «Товари з варіантами» is on)
  // and the photos, side by side
  const withVariants = docs.filter((p) => p.enableVariants).map((p) => p.id)
  const [{ docs: vdocs }, { docs: media }, lockSale] = await Promise.all([
    withVariants.length
      ? payload.find({
          collection: 'variants',
          where: { and: [{ product: { in: withVariants } }, { _status: { equals: 'published' } }] },
          pagination: false,
          depth: 0,
          overrideAccess: false,
          select: { title: true, product: true, priceInUAH: true, inventory: true, options: true },
        })
      : { docs: [] },
    payload.find({
      collection: 'media',
      where: { id: { in: [...ids, ...variantImages].filter(Boolean) as number[] } },
      pagination: false,
      depth: 0,
      overrideAccess: false,
      select: { url: true, filename: true },
    }),
    saleLocked(payload),
  ])
  // A variant's photo: the gallery image tied to one of its options (as the cart shows it: Cart/lines lineImage)
  const variantImage = (p: (typeof docs)[number], v: (typeof vdocs)[number]) => {
    const opts = (v.options ?? []).map(idOf)
    return idOf(p.gallery?.find((g) => opts.includes(idOf(g.variantOption)))?.image)
  }
  const variantsOf = (p: (typeof docs)[number]): BundleVariant[] =>
    vdocs
      .filter((v) => idOf(v.product) === p.id && v.priceInUAH)
      .map((v) => {
        const img = variantImage(p, v)
        return {
          id: v.id,
          // «Шейкер — Синій — 700 мл» → «Синій / 700 мл» (the options, written as the cart writes them)
          label: (v.title ?? '').startsWith(`${p.title} — `)
            ? (v.title ?? '').slice(p.title.length + 3).replace(/ — /g, ' / ')
            : (v.title ?? ''),
          price: v.priceInUAH ?? 0,
          inStock: (v.inventory ?? 0) > 0,
          image: img ? (urlOf.get(img) ?? null) : null,
        }
      })
  const urlOf = new Map(media.map((m) => [m.id, (m as Media).url ?? null]))
  const catIds = (p: (typeof docs)[number]) =>
    (p.categories ?? []).map((c) => (typeof c === 'object' ? c.id : c))
  const products: BundleProduct[] = docs.flatMap((p, i) => {
    const variants = p.enableVariants ? variantsOf(p) : []
    // A product with variants but none priced can't go in
    if (p.enableVariants && !variants.length) return []
    return [
      {
        id: p.id,
        title: p.title,
        slug: p.slug ?? '',
        image: ids[i] ? (urlOf.get(ids[i] as number) ?? null) : null,
        price: variants.length ? Math.min(...variants.map((v) => v.price)) : (p.priceInUAH ?? 0),
        rating: p.ratingAvg ?? 0,
        inStock: variants.length ? variants.some((v) => v.inStock) : (p.inventory ?? 0) > 0,
        ...(lockSale && (p.compareAtPriceInUAH ?? 0) > (p.priceInUAH ?? 0) ? { locked: true } : {}),
        text: p.meta?.description ?? '',
        categories: catIds(p),
        variants,
      },
    ]
  })
  // Tabs: the shop's own categories (not sections, brands or collections) holding 2+ of the products but not all
  const counts = new Map<number, number>()
  for (const p of products) for (const c of p.categories) counts.set(c, (counts.get(c) ?? 0) + 1)
  const candidates = [...counts].filter(([, n]) => n >= 2 && n < products.length).map(([id]) => id)
  // Tab names, ready sets and the gift, side by side
  const [{ docs: cats }, presetDefs, gift] = await Promise.all([
    candidates.length
      ? payload.find({
          collection: 'categories',
          where: { and: [{ id: { in: candidates } }, { kind: { equals: 'category' } }] },
          pagination: false,
          depth: 0,
          overrideAccess: false,
          select: { title: true, sortOrder: true },
        })
      : { docs: [] },
    bundlePresets(payload, slug),
    bundleGift(payload),
  ])
  const tabs: BundleTab[] = cats
    .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
    .map((c) => ({ id: c.id, title: c.title, count: counts.get(c.id) ?? 0 }))
  // «Готові набори»: only the builder's products that are on sale now, enough for the first discount
  const offered = new Set(products.filter((p) => p.inStock).map((p) => p.id))
  const presets = presetDefs
    .map((p) => ({
      title: p.title,
      products: p.products.filter((id) => offered.has(id)).slice(0, def.max),
    }))
    .filter((p) => p.products.length >= Math.max(2, def.tiers[0].count))
  return {
    // A gift out of stock is not offered (the cart wouldn't add it either)
    def: def.gift && !def.gift.available ? { ...def, gift: undefined } : def,
    text,
    chips,
    products,
    tabs: tabs.length >= 2 ? tabs.slice(0, 8) : [],
    gift,
    presets,
  }
}

export default async function BundlePage({ params, searchParams }: Args) {
  const { slug } = await params
  // A «Купують разом» set (lib/together.server) has no builder: the cart's «Змінити» leads to its product's block
  if (slug.startsWith(TOGETHER_PREFIX)) {
    const id = Number(slug.slice(TOGETHER_PREFIX.length))
    const payload = await getPayload({ config: configPromise })
    const product = Number.isInteger(id)
      ? await payload.findByID({
          collection: 'products',
          id,
          depth: 0,
          select: { slug: true },
          disableErrors: true,
          overrideAccess: false,
        })
      : null
    if (!product?.slug) notFound()
    redirect(`/products/${product.slug}#together`)
  }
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
            <Link
              className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-heading"
              href="/bundle"
            >
              <ArrowLeft aria-hidden className="size-4" /> Усі набори
            </Link>
            <h1 className="text-[30px] leading-[1.1] text-heading min-[1050px]:text-[40px]">
              <Accent text={data.def.title} />
            </h1>
            {data.text && (
              <p className="line-clamp-3 max-w-180 text-base leading-6 text-muted-foreground lg:line-clamp-2">
                {data.text}
              </p>
            )}
            {data.chips ? (
              <nav
                aria-label="Інші набори"
                className="-mx-[clamp(1rem,4vw,3rem)] mt-2 overflow-x-auto px-[clamp(1rem,4vw,3rem)] scrollbar-none"
              >
                <ul className="flex gap-6">
                  {data.chips.map((c) => (
                    <li className="shrink-0" key={c.url}>
                      <Link
                        aria-current={c.current ? 'page' : undefined}
                        className={cn(
                          'block border-b-2 pt-1 pb-3 text-[15px] font-medium whitespace-nowrap transition-colors',
                          c.current
                            ? 'border-heading text-heading'
                            : 'border-transparent text-muted-foreground hover:text-heading',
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
          <BundleBuilder
            def={data.def}
            edit={edit}
            gift={data.gift}
            key={edit ?? 'new'}
            presets={data.presets}
            products={data.products}
            tabs={data.tabs}
          />
        </div>
      </div>
    </>
  )
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params
  const g = await getCachedGlobal('bundles', 0)()
  const b = (g.builders ?? []).find((x) => x.slug === slug)
  return staticPageMeta(
    `/bundle/${slug}`,
    b?.title ?? 'Збери свій набір',
    b?.text ?? 'Складіть свій набір із того, що подобається, і замовте все разом.',
  )
}
