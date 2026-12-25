// Reviews typed into the block that name a product: photo cards in a slider, the look of the shop's own reviews
// (./ShopReviews ReviewCard) — the product's photo with the review's detail as a pill, stars, the text, the author and
// a link to the product — beside a coloured card with the block's text (and the rating, when one is typed in). A review
// whose product is gone keeps its text. Server component; uses the Payload Local API and shared/SliderSection.
import configPromise from '@payload-config'
import { Quote } from 'lucide-react'
import { getPayload } from 'payload'
import React from 'react'

import type { WallReview } from '@/lib/reviewsWall.server'
import type { Media, ReviewsWallBlock } from '@/payload-types'

import { SliderSection } from '../shared/SliderSection'
import { ReviewCard, Stars } from './ShopReviews'

type Props = Pick<ReviewsWallBlock, 'eyebrow' | 'heading' | 'text' | 'rating' | 'count' | 'reviews'>

export async function ProductReviews({ eyebrow, heading, text, rating, count, reviews }: Props) {
  const list = reviews ?? []
  const slugs = list.map((r) => r.productSlug?.trim()).filter((x): x is string => !!x)
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'products',
    where: { and: [{ slug: { in: slugs } }, { _status: { equals: 'published' } }] },
    depth: 1,
    limit: slugs.length,
    pagination: false,
    overrideAccess: false,
    select: { title: true, slug: true, gallery: true },
  })
  const productOf = (slug?: string | null): WallReview['product'] => {
    const p = docs.find((d) => d.slug === slug?.trim())
    const image = p?.gallery?.[0]?.image
    return p?.slug
      ? { title: p.title, slug: p.slug, image: typeof image === 'object' ? (image as Media) : null }
      : null
  }
  const score = Number(String(rating ?? '').replace(',', '.'))
  return (
    <section className="container">
      <SliderSection
        eyebrow={eyebrow}
        fixed={
          text || score ? (
            <div className="flex items-center gap-4 rounded-[calc(var(--radius)*1.6)] bg-primary px-5 py-4 text-primary-foreground lg:h-full lg:flex-col lg:items-start lg:justify-between lg:gap-6 lg:p-7">
              {score ? (
                <div className="grid gap-1.5 lg:gap-3">
                  <p className="text-[40px] leading-none font-bold tracking-tight lg:text-[64px]">
                    {rating}
                  </p>
                  <Stars className="size-4 lg:size-5" value={score} />
                  {count && <p className="text-sm lg:text-base">{count}</p>}
                </div>
              ) : (
                <Quote
                  aria-hidden
                  className="size-9 shrink-0 lg:size-16"
                  fill="currentColor"
                  strokeWidth={0}
                />
              )}
              {text && <p className="text-[15px] leading-6 lg:text-lg lg:leading-7">{text}</p>}
            </div>
          ) : undefined
        }
        heading={heading || 'Що кажуть покупці'}
        itemClassName="basis-[80%] sm:basis-1/2 lg:basis-1/3"
        label="Відгуки покупців"
      >
        {list.map((r, i) => (
          <ReviewCard
            key={r.id ?? i}
            note={r.detail}
            r={{
              id: i,
              name: r.author,
              rating: r.stars ?? 5,
              text: r.text,
              verified: false,
              photo: null,
              product: productOf(r.productSlug),
            }}
          />
        ))}
      </SliderSection>
    </section>
  )
}
