// Product list block: published products of one category as a slider (phones swipe with the next card
// peeking), a 2/4-column grid, or a banner (a tall photo with heading, text and a button beside a 2×2 grid,
// on a soft green band). Cards are components/ProductCard. Uses the Payload Local API and ../shared.
import configPromise from '@payload-config'
import Link from 'next/link'
import { getPayload } from 'payload'
import React from 'react'

import { Media } from '@/components/Media'
import { ProductCard, type ProductCardData } from '@/components/ProductCard'
import type { ProductListBlock as Props } from '@/payload-types'

import { categoryHref, SectionHeading } from '../shared/SectionHeading'
import { SliderSection } from '../shared/SliderSection'

const CARD_SIZES = '(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 45vw'

export const ProductListBlock: React.FC<Props> = async (props) => {
  const { eyebrow, heading, linkLabel, category, layout = 'slider', limit, text, image } = props
  const categoryId = typeof category === 'object' ? category?.id : category
  if (!categoryId) return null

  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'products',
    depth: 1,
    limit: layout === 'banner' ? Math.min(limit ?? 4, 4) : (limit ?? 8),
    overrideAccess: false,
    pagination: false,
    where: { and: [{ categories: { in: [categoryId] } }, { _status: { equals: 'published' } }] },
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
  })
  const products = docs as ProductCardData[]
  if (!products.length) return null

  const href = categoryHref(category)

  if (layout === 'banner') {
    return (
      <section>
        <div className="container grid gap-6 lg:grid-cols-[3fr_2fr] lg:gap-8">
          {/* Like the theme's banner product list: the photo fills its column, a dark gradient at the bottom
              carries the white heading, text and a white button. */}
          <Link
            className="group relative flex min-h-[360px] flex-col justify-end overflow-hidden rounded-[var(--radius)] bg-muted sm:min-h-[420px] lg:min-h-0"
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
            <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />
            <span className="relative block p-6 text-white md:p-8">
              {heading && (
                <span className="block font-heading text-[28px] leading-[1.1] font-bold tracking-[-0.025em] md:text-[32px]">
                  {heading}
                </span>
              )}
              {text && <span className="mt-3 block max-w-md text-white/85">{text}</span>}
              {linkLabel && (
                <span className="mt-5 inline-flex h-11 items-center rounded-[var(--radius)] bg-white px-5 text-sm font-medium text-heading transition-colors group-hover:bg-secondary">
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
      <SliderSection eyebrow={eyebrow} heading={heading} href={href} label={heading || 'Товари'} linkLabel={linkLabel}>
        {products.map((p) => (
          <ProductCard key={p.id} product={p} sizes={CARD_SIZES} />
        ))}
      </SliderSection>
    </section>
  )
}
