// Product page in the BioHarmony look (the theme's templates/product.json order): breadcrumbs, title with
// the subtitle and volume chip, gallery (right on desktop; sale badge, zoom lightbox), buy box (sale price,
// option pills, stock, quantity, «У кошик», delivery info, floating pill bar) with «Часто купують разом»;
// then the product landing (or the plain «Опис»), «Характеристики» (Products.specs), texts from «Спільні блоки»
// (before / after the landing), «Вам також сподобається», «Ви переглядали» and the FAQ — the product's own
// questions with the shared ones before / after them (lib/sharedContent.server). Selection lives in the URL (?variant=…). Uses the Payload Local API (draft-aware),
// product/* components and Product + FAQPage JSON-LD.
import { categoryPath } from '@/lib/categoryPath'
import type { Category, Media, Product, Variant } from '@/payload-types'

import { RenderBlocks } from '@/blocks/RenderBlocks'
import type { ProductCardData } from '@/components/ProductCard'
import { BoughtTogether, type BoughtItem } from '@/components/product/BoughtTogether'
import { Gallery } from '@/components/product/Gallery'
import { ProductBuyBox } from '@/components/product/ProductBuyBox'
import { ProductFaq } from '@/components/product/ProductFaq'
import { ProductLanding } from '@/components/product/ProductLanding'
import { ProductSpecs } from '@/components/product/ProductSpecs'
import { SharedTexts } from '@/components/product/SharedTexts'
import { mergeFaq, sharedForProduct } from '@/lib/sharedContent.server'
import { RecentlyViewed } from '@/components/product/RecentlyViewed'
import { RelatedProducts } from '@/components/product/RelatedProducts'
import { SaleBadge } from '@/components/product/SaleBadge'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { draftMode } from 'next/headers'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import React from 'react'
import { ProductReviews } from '@/components/reviews/ProductReviews'
import { Stars } from '@/components/reviews/Stars'
import { pluralUk } from '@/lib/plural'
import { Metadata } from 'next'

type Args = {
  params: Promise<{
    slug: string
  }>
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params
  const product = await queryProductBySlug({ slug })

  if (!product) return notFound()

  const gallery = product.gallery?.filter((item) => typeof item.image === 'object') || []

  const metaImage = typeof product.meta?.image === 'object' ? product.meta?.image : undefined
  const canIndex = product._status === 'published'

  const seoImage = metaImage || (gallery.length ? (gallery[0]?.image as Media) : undefined)

  return {
    description: product.meta?.description || '',
    openGraph: seoImage?.url
      ? {
          images: [
            {
              alt: seoImage?.alt,
              height: seoImage.height!,
              url: seoImage?.url,
              width: seoImage.width!,
            },
          ],
        }
      : null,
    robots: {
      follow: canIndex,
      googleBot: {
        follow: canIndex,
        index: canIndex,
      },
      index: canIndex,
    },
    title: product.meta?.title || product.title,
  }
}

export default async function ProductPage({ params }: Args) {
  const { slug } = await params
  const product = await queryProductBySlug({ slug })

  if (!product) return notFound()

  const gallery =
    product.gallery
      ?.filter((item) => typeof item.image === 'object')
      .map((item) => ({
        ...item,
        image: item.image as Media,
      })) || []

  const metaImage = typeof product.meta?.image === 'object' ? product.meta?.image : undefined
  const hasStock = product.enableVariants
    ? product?.variants?.docs?.some((variant) => {
        if (typeof variant !== 'object') return false
        return variant.inventory && variant?.inventory > 0
      })
    : product.inventory! > 0

  // Real (current) prices in hryvnias; the old sale price stays out of the structured data.
  const prices = (
    product.enableVariants && product.variants?.docs?.length
      ? product.variants.docs.map((v) => (typeof v === 'object' ? v.priceInUAH : null))
      : [product.priceInUAH]
  ).filter((p): p is number => typeof p === 'number')

  const productJsonLd = {
    name: product.title,
    '@context': 'https://schema.org',
    '@type': 'Product',
    description: product.meta?.description || product.landing?.purpose || undefined,
    image: metaImage?.url ?? gallery[0]?.image?.url,
    ...(product.sku ? { sku: product.sku } : {}),
    ...((product.ratingCount ?? 0) > 0
      ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: product.ratingAvg, reviewCount: product.ratingCount, bestRating: 5, worstRating: 1 } }
      : {}),
    offers: {
      '@type': 'AggregateOffer',
      availability: hasStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      lowPrice: prices.length ? Math.min(...prices) / 100 : undefined,
      highPrice: prices.length ? Math.max(...prices) / 100 : undefined,
      offerCount: Math.max(1, prices.length),
      priceCurrency: 'UAH',
    },
  }

  const category = product.categories?.find((c): c is Category => typeof c === 'object')
  const related = await queryRelatedProducts(product)
  const boughtTogether = await queryBoughtTogether(related)
  const subtitle = product.landing?.subtitle
  const shared = await sharedForProduct(product)
  const volume = product.landing?.volume

  return (
    <React.Fragment>
      <script
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(productJsonLd).replace(/</g, '\\u003c'),
        }}
        type="application/ld+json"
      />
      <div className="container pt-6 pb-4 md:pt-8">
        {/* Phone: crumbs, title, photos, buy box. Desktop: crumbs + title + buy box left, photos right. */}
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr] xl:gap-x-16">
          <div className="lg:col-start-1 lg:row-start-1">
            <nav aria-label="Навігаційний ланцюжок" className="mb-3 text-sm text-muted-foreground">
              <ol className="flex items-center gap-x-1.5 whitespace-nowrap">
                <li>
                  <Link className="hover:text-primary" href="/">
                    Головна
                  </Link>
                </li>
                {category?.slug && (
                  <li className="flex shrink-0 items-center gap-x-1.5">
                    <span aria-hidden>/</span>
                    <Link className="hover:text-primary" href={categoryPath(category.slug, category.kind)}>
                      {category.title}
                    </Link>
                  </li>
                )}
                <li className="flex min-w-0 items-center gap-x-1.5">
                  <span aria-hidden>/</span>
                  <span aria-current="page" className="truncate text-foreground">
                    {product.title}
                  </span>
                </li>
              </ol>
            </nav>
            <h1 className="mb-5 text-[28px] leading-tight md:text-4xl lg:mb-6">{product.title}</h1>
            {(product.ratingCount ?? 0) > 0 && (
              <a className="-mt-3 mb-5 flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-heading lg:-mt-4" href="#reviews">
                <Stars value={product.ratingAvg ?? 0} />
                <span className="tabular-nums">
                  {(product.ratingAvg ?? 0).toLocaleString('uk-UA', { maximumFractionDigits: 1 })} · {product.ratingCount}{' '}
                  {pluralUk(product.ratingCount ?? 0, ['відгук', 'відгуки', 'відгуків'])}
                </span>
              </a>
            )}
          </div>

          <div className="mb-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:mb-0">
            <div className="lg:sticky lg:top-6">
              <Gallery
                badge={<SaleBadge product={product} />}
                gallery={gallery}
                title={product.title}
              />
            </div>
          </div>

          <div className="lg:col-start-1 lg:row-start-2">
            {/* The theme's bh_sub block: the subtitle and the volume chip (under the photos on phones). */}
            {(subtitle || volume) && (
              <p className="-mt-1 mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-base leading-snug md:text-[17px] text-muted-foreground lg:-mt-3 lg:mb-5">
                {subtitle && <span>{subtitle}</span>}
                {volume && (
                  <span className="rounded-full bg-muted px-3 py-0.5 text-sm text-heading">{volume}</span>
                )}
              </p>
            )}
            <ProductBuyBox product={product} />
            {boughtTogether.length > 0 && (
              <div className="mt-8">
                <BoughtTogether items={boughtTogether} product={product} />
              </div>
            )}
          </div>
        </div>
      </div>

      <SharedTexts pieces={shared.textBefore} />
      <ProductLanding product={product} />
      <ProductSpecs specs={product.specs} />
      <SharedTexts pieces={shared.textAfter} />

      {product.layout?.length ? <RenderBlocks blocks={product.layout} /> : <></>}

      <RelatedProducts products={related} />
      <RecentlyViewed productID={product.id} />
      <ProductReviews productId={product.id} title={product.title} />
      <ProductFaq faq={mergeFaq(product.faq, shared)} />

      {/* Room for the floating buy bar, so it never covers the last lines. */}
      <div aria-hidden className="h-20" />
    </React.Fragment>
  )
}

/** product.relatedProducts, or else other products from the same categories (up to 10). */
async function queryRelatedProducts(product: Product): Promise<ProductCardData[]> {
  const pick = (p: Product): ProductCardData => ({
    id: p.id,
    title: p.title,
    slug: p.slug,
    gallery: p.gallery,
    priceInUAH: p.priceInUAH,
    compareAtPriceInUAH: p.compareAtPriceInUAH,
    enableVariants: p.enableVariants,
    inventory: p.inventory,
    categories: p.categories,
  })
  const chosen = (product.relatedProducts ?? []).filter(
    (p): p is Product => typeof p === 'object' && p._status === 'published',
  )
  if (chosen.length) return chosen.map(pick)

  const categoryIDs = (product.categories ?? []).map((c) => (typeof c === 'object' ? c.id : c))
  if (!categoryIDs.length) return []

  const payload = await getPayload({ config: configPromise })
  const result = await payload.find({
    collection: 'products',
    depth: 1,
    limit: 10,
    pagination: false,
    select: {
      title: true,
      slug: true,
      gallery: true,
      priceInUAH: true,
      compareAtPriceInUAH: true,
      enableVariants: true,
      inventory: true,
      categories: true,
    },
    where: {
      and: [
        { id: { not_equals: product.id } },
        { categories: { in: categoryIDs } },
        { _status: { equals: 'published' } },
      ],
    },
  })
  return result.docs.map((p) => pick(p as Product))
}

/**
 * «Часто купують разом»: the first 2 in-stock products of the related list (chosen related products, else
 * the same categories), with their in-stock variants, cheapest first.
 */
async function queryBoughtTogether(related: ProductCardData[]): Promise<BoughtItem[]> {
  const ids = related.slice(0, 8).map((p) => p.id)
  if (!ids.length) return []
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'products',
    depth: 1,
    limit: ids.length,
    pagination: false,
    where: { and: [{ id: { in: ids } }, { _status: { equals: 'published' } }] },
    select: {
      title: true,
      slug: true,
      gallery: true,
      priceInUAH: true,
      compareAtPriceInUAH: true,
      enableVariants: true,
      inventory: true,
      variants: true,
    },
    populate: {
      variants: { title: true, priceInUAH: true, compareAtPriceInUAH: true, inventory: true },
    },
  })
  const byID = new Map(docs.map((d) => [d.id, d as Product]))

  const items: BoughtItem[] = []
  for (const id of ids) {
    const p = byID.get(id)
    if (!p) continue
    const variants = p.enableVariants
      ? (p.variants?.docs ?? [])
          .filter((v): v is Variant => typeof v === 'object' && (v.inventory ?? 0) > 0)
          .filter((v) => typeof v.priceInUAH === 'number')
          .sort((a, b) => (a.priceInUAH ?? 0) - (b.priceInUAH ?? 0))
          .map((v) => ({
            id: v.id,
            // «Product — 1 місяць — Міні» → «1 місяць / Міні»
            label: (v.title ?? '').replace(`${p.title} — `, '').split(' — ').join(' / '),
            price: v.priceInUAH!,
            compareAt: v.compareAtPriceInUAH,
            inventory: v.inventory ?? 0,
          }))
      : []
    const inStock = p.enableVariants ? variants.length > 0 : (p.inventory ?? 0) > 0
    if (!inStock) continue
    const image = p.gallery?.find((g) => typeof g.image === 'object' && g.image?.url)?.image
    items.push({
      id: p.id,
      title: p.title,
      slug: p.slug,
      image: typeof image === 'object' ? image?.url : null,
      price: p.priceInUAH,
      compareAt: p.compareAtPriceInUAH,
      inventory: p.inventory ?? 0,
      variants,
    })
    if (items.length === 2) break
  }
  return items
}

const queryProductBySlug = async ({ slug }: { slug: string }) => {
  const { isEnabled: draft } = await draftMode()

  const payload = await getPayload({ config: configPromise })

  const result = await payload.find({
    collection: 'products',
    depth: 3,
    draft,
    limit: 1,
    overrideAccess: draft,
    pagination: false,
    where: {
      and: [
        {
          slug: {
            equals: slug,
          },
        },
        ...(draft ? [] : [{ _status: { equals: 'published' } }]),
      ],
    },
    populate: {
      variants: {
        title: true,
        priceInUAH: true,
        compareAtPriceInUAH: true,
        inventory: true,
        options: true,
      },
    },
  })

  return result.docs?.[0] || null
}
