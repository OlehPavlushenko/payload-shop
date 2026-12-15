// Product page: on desktop the gallery on the left (sticky under the header, --sticky-top; sale badge, zoom
// lightbox, video) and the buy column on the right — breadcrumbs, brand, title, rating, the subtitle, volume and «Вистачає на» chips,
// the buy box (price, a quiet installments · bonuses line, option pills, stock, quantity, «У кошик», compare and price
// watch as quiet links, delivery info, floating pill bar) and «Часто купують разом» under it, out of the first
// screen. On phones the gallery comes first, right under the header, then brand, title, rating and price;
// then the product landing (or the plain «Опис»), «Характеристики» (Products.specs), texts from «Спільні блоки»
// (before / after the landing), «Вам також сподобається», «Ви переглядали» and the FAQ — the product's own
// questions with the shared ones before / after them (lib/sharedContent.server). Selection lives in the URL (?variant=…). Uses the Payload Local API (draft-aware),
// product/* components and Product (an Offer per variant, brand, photos, rating) + BreadcrumbList + FAQPage JSON-LD;
// canonical /products/<slug> and Open Graph via lib/seo. Cached HTML (ISR) — see `revalidate` below.
import { categoryPath } from '@/lib/categoryPath'
import type { Category, Media, Product, Variant } from '@/payload-types'

import { RenderBlocks } from '@/blocks/RenderBlocks'
import type { ProductCardData } from '@/components/ProductCard'
import { boughtTogetherIDs } from '@/lib/recommendations.server'
import { togetherPercent } from '@/lib/together.server'
import { BoughtTogether, type BoughtItem } from '@/components/product/BoughtTogether'
import { Gallery } from '@/components/product/Gallery'
import { ProductBuyBox } from '@/themes/active/ProductBuyBox'
import { ProductFaq } from '@/components/product/ProductFaq'
import { ProductParams } from '@/components/product/ProductParams'
import { ProductLanding } from '@/components/product/ProductLanding'
import { ProductSpecs } from '@/components/product/ProductSpecs'
import { SharedTexts } from '@/components/product/SharedTexts'
import { mergeFaq, sharedForProduct } from '@/lib/sharedContent.server'
import { RecentlyViewed } from '@/components/product/RecentlyViewed'
import { RelatedProducts } from '@/components/product/RelatedProducts'
import { SaleBadge } from '@/components/product/SaleBadge'
import { SocialProofLine } from '@/components/social/SocialProof'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { draftMode } from 'next/headers'
import Link from 'next/link'
import { HomeCrumb } from '@/components/HomeCrumb'
import { notFound } from 'next/navigation'
import React from 'react'
import { ProductReviews } from '@/components/reviews/ProductReviews'
import { featureOn } from '@/lib/features'
import { Stars } from '@/components/reviews/Stars'
import { pluralUk } from '@/lib/plural'
import { Metadata } from 'next'
import { JsonLd } from '@/components/JsonLd'
import { absUrl, breadcrumbLd, ogBase, seoTitle } from '@/lib/seo'

type Args = {
  params: Promise<{
    slug: string
  }>
}

// Cached HTML (ISR): no page is built ahead (a big catalogue would make every build long); each one is rendered on
// its first visit and then served to everyone. A save of the product, its variants, reviews, categories,
// discounts, shared texts or settings drops it at once (lib/productPages.server); what other products show here
// («Схожі», «Купують разом», co-purchases) refreshes by time. Draft previews (draftMode) bypass the cache.
// Rendering it took ~130 ms of CPU per visit, so one process managed ~8 product pages a second (scale test 2026-12-09).
export const revalidate = 600

export async function generateStaticParams() {
  return []
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params
  const product = await queryProductBySlug({ slug })

  if (!product) return notFound()

  const gallery = product.gallery?.filter((item) => typeof item.image === 'object') || []

  const metaImage = typeof product.meta?.image === 'object' ? product.meta?.image : undefined
  const canIndex = product._status === 'published'

  const seoImage = metaImage || (gallery.length ? (gallery[0]?.image as Media) : undefined)

  const title = product.meta?.title || product.title
  const description = product.meta?.description || product.landing?.purpose || ''
  return {
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      ...ogBase(),
      title,
      ...(description ? { description } : {}),
      url: absUrl(`/products/${product.slug}`),
      ...(seoImage?.url
        ? {
            images: [
              {
                alt: seoImage.alt || product.title,
                height: seoImage.height ?? undefined,
                url: absUrl(seoImage.url),
                width: seoImage.width ?? undefined,
              },
            ],
          }
        : {}),
    },
    robots: {
      follow: canIndex,
      googleBot: {
        follow: canIndex,
        index: canIndex,
      },
      index: canIndex,
    },
    title: seoTitle(product.meta?.title, product.title),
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

  // Product structured data: every photo, the brand (its brand category), one Offer per variant (or the product's own),
  // the rating only when there are published reviews. Prices are the current ones in hryvnias.
  const url = absUrl(`/products/${product.slug}`)
  const brandCat = product.categories?.find(
    (c): c is Category => typeof c === 'object' && c?.kind === 'brand',
  )
  const images = [
    ...new Set(
      [metaImage?.url, ...gallery.map((g) => g.image?.url)]
        .filter((u): u is string => !!u)
        .map((u) => absUrl(u)),
    ),
  ].slice(0, 10)
  const inStock = (n?: number | null) =>
    (n ?? 0) > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock'
  // Merchant listing extras Google recommends: returns within 14 days (the shop's policy page), delivery across Ukraine
  const terms = {
    hasMerchantReturnPolicy: {
      '@type': 'MerchantReturnPolicy',
      applicableCountry: 'UA',
      returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow',
      merchantReturnDays: 14,
      returnMethod: 'https://schema.org/ReturnByMail',
      merchantReturnLink: absUrl('/return-policy'),
    },
    shippingDetails: {
      '@type': 'OfferShippingDetails',
      shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'UA' },
      deliveryTime: {
        '@type': 'ShippingDeliveryTime',
        handlingTime: { '@type': 'QuantitativeValue', minValue: 0, maxValue: 1, unitCode: 'DAY' },
        transitTime: { '@type': 'QuantitativeValue', minValue: 1, maxValue: 3, unitCode: 'DAY' },
      },
    },
  }
  const variantDocs = product.enableVariants
    ? (product.variants?.docs ?? []).filter(
        (v): v is Variant => typeof v === 'object' && typeof v.priceInUAH === 'number',
      )
    : []
  const offers = variantDocs.length
    ? variantDocs.map((v) => ({
        '@type': 'Offer',
        name: v.title || undefined,
        ...(v.sku ? { sku: v.sku } : {}),
        price: ((v.priceInUAH ?? 0) / 100).toFixed(2),
        priceCurrency: 'UAH',
        availability: inStock(v.inventory),
        itemCondition: 'https://schema.org/NewCondition',
        url: `${url}?variant=${v.id}`,
        ...terms,
      }))
    : prices.length
      ? [
          {
            '@type': 'Offer',
            price: (prices[0] / 100).toFixed(2),
            priceCurrency: 'UAH',
            availability: hasStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
            itemCondition: 'https://schema.org/NewCondition',
            url,
            ...terms,
          },
        ]
      : []
  const productJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.title,
    url,
    description: product.meta?.description || product.landing?.purpose || undefined,
    ...(images.length ? { image: images } : {}),
    ...(product.sku ? { sku: product.sku } : {}),
    ...(brandCat ? { brand: { '@type': 'Brand', name: brandCat.title } } : {}),
    ...((product.ratingCount ?? 0) > 0
      ? {
          aggregateRating: {
            '@type': 'AggregateRating',
            ratingValue: Number((product.ratingAvg ?? 0).toFixed(1)),
            reviewCount: product.ratingCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
    ...(offers.length ? { offers } : {}),
  }

  const category = product.categories?.find((c): c is Category => typeof c === 'object')
  const [related, boughtTogether, setPercent, shared] = await Promise.all([
    queryRelatedProducts(product),
    queryBoughtTogether(product),
    getPayload({ config: configPromise }).then(togetherPercent),
    sharedForProduct(product),
  ])
  const supply = product.landing?.supply
  const subtitle = product.landing?.subtitle
  const volume = product.landing?.volume

  return (
    // ?variant / ?option reach the client parts through ProductParams (the cached HTML has none)
    <ProductParams>
      <JsonLd
        data={[
          productJsonLd,
          breadcrumbLd([
            ...(category
              ? [{ name: category.title, path: categoryPath(category.slug ?? '', category.kind) }]
              : []),
            { name: product.title, path: `/products/${product.slug}` },
          ]),
        ]}
      />
      <div className="container pt-3 pb-4 md:pt-6 lg:pt-8">
        {/* Phone: photos, then the buy column. Tablet (md): two equal columns, so the price and «У кошик» are on the
            first screen. Desktop: photos left (sticky, with thumbnails), the buy column right. */}
        <div className="product-main grid grid-cols-[minmax(0,1fr)] gap-x-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-x-10 xl:gap-x-14">
          <div className="product-gallery mb-5 md:mb-0">
            <div className="md:sticky md:top-[var(--sticky-top,24px)] md:transition-[top] md:duration-300">
              <Gallery
                badge={<SaleBadge product={product} />}
                product={product}
                gallery={gallery}
                title={product.title}
              />
            </div>
          </div>

          <div>
            <nav
              aria-label="Навігаційний ланцюжок"
              className="mb-4 hidden text-sm text-muted-foreground md:block"
            >
              <ol className="flex items-center gap-x-1.5 whitespace-nowrap">
                <li className="flex">
                  <HomeCrumb />
                </li>
                {category?.slug && (
                  <li className="flex shrink-0 items-center gap-x-1.5">
                    <span aria-hidden>/</span>
                    <Link
                      className="hover:text-primary"
                      href={categoryPath(category.slug, category.kind)}
                    >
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
            {brandCat?.slug && (
              <Link
                className="mb-1.5 inline-block text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase hover:text-primary"
                href={categoryPath(brandCat.slug, brandCat.kind)}
              >
                {brandCat.title}
              </Link>
            )}
            <h1 className="mb-3 text-[22px] leading-tight sm:text-[26px] lg:text-[32px]">
              {product.title}
            </h1>
            {(product.ratingCount ?? 0) > 0 && (
              <a
                className="mb-3 flex w-fit items-center gap-2 text-sm text-muted-foreground hover:text-heading"
                href="#reviews"
              >
                <Stars value={product.ratingAvg ?? 0} />
                <span className="tabular-nums">
                  {(product.ratingAvg ?? 0).toLocaleString('uk-UA', { maximumFractionDigits: 1 })} ·{' '}
                  {product.ratingCount}{' '}
                  {pluralUk(product.ratingCount ?? 0, ['відгук', 'відгуки', 'відгуків'])}
                </span>
              </a>
            )}
            {/* «Купили N разів за тиждень» from real orders (nothing below the admin's thresholds) */}
            <SocialProofLine className="mb-3" id={product.id} variant="page" />
            {/* The theme's bh_sub block: the subtitle (its own line when chips follow, so a chip never wraps alone) and the chips */}
            {(subtitle || volume || supply) && (
              <p className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-[15px] leading-snug text-muted-foreground md:text-base">
                {subtitle && (
                  <span className={volume || supply ? 'basis-full' : undefined}>{subtitle}</span>
                )}
                {volume && (
                  <span className="rounded-full bg-muted px-3 py-0.5 text-sm text-heading">
                    {volume}
                  </span>
                )}
                {supply && (
                  <span className="rounded-full bg-muted px-3 py-0.5 text-sm text-heading">
                    Вистачає на {supply}
                  </span>
                )}
              </p>
            )}
            <ProductBuyBox product={product} />
            {boughtTogether.length > 0 && (
              <div className="mt-10">
                <BoughtTogether
                  items={boughtTogether}
                  noDiscount={product.noSetDiscount === true}
                  percent={setPercent}
                  product={product}
                  supply={product.landing?.supply}
                />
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
      {featureOn('reviews') && <ProductReviews productId={product.id} title={product.title} />}
      <ProductFaq faq={mergeFaq(product.faq, shared)} />
      {/* The floating buy bar's room is under the footer (globals.css: body:has([data-floating-bottom])) */}
    </ProductParams>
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
    overrideAccess: true,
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
    // Cards read a category's name / slug / kind (brand line, promo badges), not its texts and blocks
    populate: { categories: { title: true, slug: true, kind: true } },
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
 * «Часто купують разом»: the first 2 in-stock products of lib/recommendations.server boughtTogetherIDs (the product's
 * «Купують разом» picks, then what real orders bought with it, then «Схожі товари», then the same categories), with
 * their in-stock variants, cheapest first.
 */
async function queryBoughtTogether(product: Product): Promise<BoughtItem[]> {
  const ids = await boughtTogetherIDs(product)
  if (!ids.length) return []
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'products',
    overrideAccess: true,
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
      landing: { supply: true },
      noSetDiscount: true,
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
      supply: p.landing?.supply,
      noDiscount: p.noSetDiscount === true,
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
    // The product goes to client parts (gallery, buy box, sets) whole, so the documents it links carry only what the
    // page reads: categories → breadcrumb / brand / promo badges (not their texts, FAQ and blocks — KBs each in the
    // HTML); linked products → the «Схожі товари» cards (queryRelatedProducts pick); boughtTogether is read as ids.
    populate: {
      categories: { title: true, slug: true, kind: true },
      products: {
        title: true,
        slug: true,
        gallery: true,
        priceInUAH: true,
        compareAtPriceInUAH: true,
        enableVariants: true,
        inventory: true,
        categories: true,
        _status: true,
      },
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
