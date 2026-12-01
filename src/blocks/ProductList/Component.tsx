// Product list block: published products of one category as a slider (phones swipe with the next card
// peeking), a 2/4-column grid, or a banner (a tall photo with heading, text and a button beside a 2×2 grid,
// on a soft green band). Cards are components/ProductCard. Uses the Payload Local API and ../shared.
import configPromise from '@payload-config'
import { ArrowRight } from 'lucide-react'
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
  const { heading, linkLabel, category, layout = 'slider', limit, text, image } = props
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
      enableVariants: true,
      inventory: true,
      categories: true,
    },
  })
  const products = docs as ProductCardData[]
  if (!products.length) return null

  const href = categoryHref(category)

  if (layout === 'banner') {
    return (
      <section className="my-6 bg-secondary py-10 md:my-10 md:py-16">
        <div className="container grid gap-6 lg:grid-cols-2 lg:gap-8">
          {/* Phones: photo on top, text below in one card. Desktop: the photo fills the column and the
              text sits in a card over its bottom-left corner. */}
          <Link
            className="group flex flex-col overflow-hidden rounded-[var(--radius)] bg-card lg:relative lg:min-h-[480px] lg:justify-end lg:bg-muted"
            href={href}
          >
            <span className="relative block aspect-[4/3] overflow-hidden bg-muted lg:absolute lg:inset-0 lg:aspect-auto">
              {image && typeof image === 'object' && (
                <Media
                  fill
                  imgClassName="object-cover transition duration-700 group-hover:scale-[1.03]"
                  resource={image}
                  size="(min-width: 1024px) 45vw, 100vw"
                />
              )}
            </span>
            <span className="relative block p-5 sm:p-6 lg:m-6 lg:max-w-md lg:rounded-[var(--radius)] lg:bg-card lg:p-8 lg:shadow-[0_8px_30px_rgb(0_0_0/0.08)]">
              {heading && (
                <span className="block font-heading text-2xl leading-tight text-heading md:text-3xl">{heading}</span>
              )}
              {text && <span className="mt-3 block text-muted-foreground">{text}</span>}
              {linkLabel && (
                <span className="mt-5 inline-flex h-11 items-center gap-2 rounded-[var(--radius)] bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors group-hover:bg-primary-hover">
                  {linkLabel}
                  <ArrowRight aria-hidden className="size-4" />
                </span>
              )}
            </span>
          </Link>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-6 md:gap-x-4">
            {products.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} sizes="(min-width: 1024px) 22vw, 50vw" />
              </li>
            ))}
          </ul>
        </div>
      </section>
    )
  }

  if (layout === 'grid') {
    return (
      <section className="container py-10 md:py-14">
        <SectionHeading heading={heading} href={href} linkLabel={linkLabel} />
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
    <section className="container py-10 md:py-14">
      <SliderSection heading={heading} href={href} label={heading || 'Товари'} linkLabel={linkLabel}>
        {products.map((p) => (
          <ProductCard key={p.id} product={p} sizes={CARD_SIZES} />
        ))}
      </SliderSection>
    </section>
  )
}
