// Product list block: published products of one category as a slider (phones swipe with the next card
// peeking), a 2/4-column grid, or a banner (a tall photo with heading, text and a button beside a 2×2 grid,
// on a soft green band), or a bento: the first product as a big tile (2×2 on desktop, full width on phones), two
// small products, a buyer's review of one of them and a video (./BentoTiles; each falls back to a product when
// missing), then up to four more products in a row (tablets and up; phones get a «Дивитися всі» button instead). Cards are components/ProductCard. Uses the Payload Local API,
// lib/reviewsWall.server and ../shared.
import configPromise from '@payload-config'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { getPayload } from 'payload'
import React from 'react'

import { Media } from '@/components/Media'
import { ProductCard } from '@/themes/active/ProductCard'
import { type ProductCardData } from '@/components/ProductCard'
import { buttonVariants } from '@/components/ui/button'
import { getShopReviews } from '@/lib/reviewsWall.server'
import type { Media as MediaDoc, ProductListBlock as Props } from '@/payload-types'

import { categoryHref, SectionHeading } from '../shared/SectionHeading'
import { SliderSection } from '../shared/SliderSection'
import { ReviewTile, VideoTile } from './BentoTiles'
import { Accent } from '@/components/Accent'
import { cardPopulate } from '@/components/SearchPanel/query'

const CARD_SIZES = '(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 45vw'

// `exclude`: products not to offer (the thank-you page leaves out what was just bought)
export const ProductListBlock: React.FC<Props & { exclude?: number[] }> = async (props) => {
  const {
    eyebrow,
    heading,
    linkLabel,
    category,
    layout = 'slider',
    limit,
    text,
    image,
    bento,
    exclude,
  } = props
  const categoryId = typeof category === 'object' ? category?.id : category
  if (!categoryId) return null

  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'products',
    depth: 1,
    // A few more than shown: sold-out ones are left out below
    limit: (layout === 'banner' ? Math.min(limit ?? 4, 4) : (limit ?? 8)) + 6,
    overrideAccess: false,
    pagination: false,
    where: {
      and: [
        { categories: { in: [categoryId] } },
        { _status: { equals: 'published' } },
        ...(exclude?.length ? [{ id: { not_in: exclude } }] : []),
      ],
    },
    select: {
      title: true,
      slug: true,
      gallery: true,
      priceInUAH: true,
      compareAtPriceInUAH: true,
      enableVariants: true,
      inventory: true,
      categories: true,
      createdAt: true,
      isNew: true,
    },
    populate: cardPopulate,
  })
  // Sold-out products don't fill a showcase (a product with variants may still have some in stock)
  const shown = layout === 'banner' ? Math.min(limit ?? 4, 4) : (limit ?? 8)
  const products = (docs as ProductCardData[])
    .filter((p) => p.enableVariants || (p.inventory ?? 0) > 0)
    .slice(0, shown)
  if (!products.length) return null

  const href = categoryHref(category)

  if (layout === 'banner') {
    return (
      <section>
        <div className="container grid gap-6 lg:grid-cols-[3fr_2fr] lg:gap-8">
          {/* Like the theme's banner product list: the photo fills its column, a dark gradient at the bottom
              carries the white heading, text and a white button. */}
          <Link
            className="group relative flex min-h-90 flex-col justify-end overflow-hidden rounded-(--radius) bg-muted sm:min-h-[420px] lg:min-h-0"
            href={href}
          >
            {image && typeof image === 'object' && (
              <Media
                fill
                imgClassName="object-cover transition duration-700 group-hover:scale-[1.03]"
                resource={image}
                size="(min-width: 1024px) 55vw, 100vw"
              />
            )}
            <span
              aria-hidden
              className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent"
            />
            <span className="relative block p-6 text-white md:p-8">
              {heading && (
                <span className="block font-heading text-[28px] leading-[1.1] font-bold tracking-[-0.025em] md:text-[32px]">
                  <Accent text={heading} />
                </span>
              )}
              {text && <span className="mt-3 block max-w-md text-white/85">{text}</span>}
              {linkLabel && (
                <span className="mt-5 inline-flex h-11 items-center rounded-(--radius) bg-white px-5 text-sm font-medium text-heading transition-colors group-hover:bg-secondary">
                  {linkLabel}
                </span>
              )}
            </span>
          </Link>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-6 md:gap-x-4">
            {products.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} sizes="(min-width: 1024px) 18vw, 50vw" />
              </li>
            ))}
          </ul>
        </div>
      </section>
    )
  }

  if (layout === 'bento') {
    const doc = async (v: unknown, collection: 'media' | 'products') =>
      v && typeof v === 'object'
        ? v
        : typeof v === 'number'
          ? await payload
              .findByID({ collection, id: v, depth: 0, overrideAccess: false })
              .catch(() => null)
          : null
    const [video, poster, videoProduct] = (await Promise.all([
      doc(bento?.video, 'media'),
      doc(bento?.poster, 'media'),
      doc(bento?.product, 'products'),
    ])) as [MediaDoc | null, MediaDoc | null, { title: string; slug?: string | null } | null]
    const hasVideo = !!video?.url && !!video.mimeType?.startsWith('video/')

    // A review of one of the shown products; past the first 8 (the home's reviews slider shows those), so the
    // two sections don't repeat the same quote
    let review = null
    if (bento?.showReview !== false) {
      const slugs = new Set(products.map((p) => p.slug))
      const { items } = await getShopReviews(16)
      const about = items.filter((r) => r.product && slugs.has(r.product.slug))
      const unseen = about.filter((r) => items.indexOf(r) >= 8)
      // The longest one fills the tile best
      const longest = (list: typeof items) =>
        [...list].sort((x, y) => y.text.length - x.text.length)[0]
      review = longest(unseen) ?? longest(about) ?? items.at(-1) ?? null
    }

    const [feature, ...rest] = products
    const small = rest.slice(0, 2)
    const more = rest.slice(2)
    // Missing review / video: one more product takes its cell
    const reviewCell = review ? <ReviewTile review={review} /> : more.shift()
    const videoCell = hasVideo ? (
      <VideoTile
        poster={poster}
        product={videoProduct?.slug ? { title: videoProduct.title, slug: videoProduct.slug } : null}
        title={bento?.title}
        video={video!}
      />
    ) : (
      more.shift()
    )
    const card = (p: ProductCardData) => <ProductCard product={p} sizes={CARD_SIZES} />
    const cells = [small[0], reviewCell, videoCell, small[1]].filter(Boolean)
    return (
      <section className="container">
        <SectionHeading eyebrow={eyebrow} heading={heading} href={href} linkLabel={linkLabel} />
        {/* Tablets: 3 columns, the feature card 2 × 2 (in 2 columns it filled the width with a 640 px photo) */}
        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-4 lg:grid-cols-4 lg:gap-x-6">
          <li className="col-span-2 md:row-span-2">
            <ProductCard
              feature
              priority={false}
              product={feature}
              sizes="(min-width: 1024px) 50vw, (min-width: 768px) 66vw, 100vw"
            />
          </li>
          {cells.map((c, i) => (
            <li key={i}>{React.isValidElement(c) ? c : card(c as ProductCardData)}</li>
          ))}
          {more.slice(0, 4).map((p) => (
            <li className="max-md:hidden" key={p.id}>
              {card(p)}
            </li>
          ))}
        </ul>
        {/* Phones stop after the bento (the row of four would make it a long canvas): the rest is one tap away */}
        <Link
          className={buttonVariants({
            variant: 'outline',
            className: 'mt-8 h-12 w-full md:hidden',
          })}
          href={href}
        >
          {linkLabel || 'Показати всі'} <ArrowRight aria-hidden className="size-4" />
        </Link>
      </section>
    )
  }

  if (layout === 'grid') {
    return (
      <section className="container">
        <SectionHeading eyebrow={eyebrow} heading={heading} href={href} linkLabel={linkLabel} />
        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 md:gap-x-4 lg:grid-cols-4">
          {products.map((p) => (
            <li key={p.id}>
              <ProductCard product={p} sizes="(min-width: 1024px) 25vw, 50vw" />
            </li>
          ))}
        </ul>
      </section>
    )
  }

  return (
    <section className="container">
      <SliderSection
        eyebrow={eyebrow}
        heading={heading}
        href={href}
        label={heading || 'Товари'}
        linkLabel={linkLabel}
      >
        {products.map((p) => (
          <ProductCard key={p.id} product={p} sizes={CARD_SIZES} />
        ))}
      </SliderSection>
    </section>
  )
}
