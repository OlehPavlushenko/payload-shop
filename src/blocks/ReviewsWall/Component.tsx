// Reviews wall block (the theme's reviews-wall): the intro with the store's rating («4.9 ★★★★★ caption»)
// beside it, then the reviews as a masonry wall of beige cards (CSS columns); phones show three with
// «Показати ще» (./ShowMore); reviews typed in with a product become photo cards in a slider (./ProductReviews). With the source «Відгуки з магазину» it renders ./ShopReviews instead (the real
// reviews in a slider), with «…стіною» ./ShopReviewsWall (the page «Відгуки про нас»). Uses ../shared/SectionIntro and lucide-react.
import { Check, Star } from 'lucide-react'
import React from 'react'

import type { ReviewsWallBlock as Props } from '@/payload-types'

import { SectionIntro } from '../shared/SectionIntro'
import { ProductReviews } from './ProductReviews'
import { ShopReviews } from './ShopReviews'
import { ShopReviewsWall } from './ShopReviewsWall'
import { ShowMore } from './ShowMore'

function Stars({ value, size = 'size-3' }: { value: number; size?: string }) {
  return (
    <span aria-label={`Оцінка ${value} з 5`} className="flex gap-0.5" role="img">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          aria-hidden
          className={`${size} ${i < Math.round(value) ? 'text-[#e0a526]' : 'text-border'}`}
          fill="currentColor"
          key={i}
          strokeWidth={0}
        />
      ))}
    </span>
  )
}

export const ReviewsWallBlock: React.FC<Props> = ({
  eyebrow,
  heading,
  text,
  rating,
  count,
  reviews,
  source,
  limit,
}) => {
  if (source === 'shop') return <ShopReviews eyebrow={eyebrow} heading={heading} limit={limit} />
  if (source === 'shopWall')
    return <ShopReviewsWall eyebrow={eyebrow} heading={heading} limit={limit} text={text} />
  if (!reviews?.length) return null
  if (reviews.some((r) => r.productSlug))
    return <ProductReviews {...{ eyebrow, heading, text, rating, count, reviews }} />
  const score = Number(String(rating ?? '').replace(',', '.'))
  return (
    <section className="container">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <SectionIntro eyebrow={eyebrow} heading={heading} size="h3" text={text} />
        {!!score && (
          <div className="flex items-center gap-3">
            <p className="font-heading text-[36px] leading-none font-bold text-heading">{rating}</p>
            <div className="grid gap-0.5">
              <Stars size="size-3.5" value={score} />
              {count && <p className="text-sm text-muted-foreground">{count}</p>}
            </div>
          </div>
        )}
      </div>
      <ShowMore step={3} total={reviews.length}>
        {reviews.map((r, i) => (
          <li
            className="mb-4 grid break-inside-avoid gap-2 rounded-lg bg-muted p-4 data-[more]:max-md:hidden"
            data-more={i >= 3 ? '' : undefined}
            key={r.id ?? i}
          >
            <Stars value={r.stars ?? 5} />
            {r.title && <p className="font-medium text-heading">{r.title}</p>}
            <blockquote className="text-base leading-6 text-foreground">{r.text}</blockquote>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
              <span className="font-medium text-heading">{r.author}</span>
              {r.detail && (
                <span className="inline-flex items-center gap-1 text-muted-foreground">
                  <Check aria-hidden className="size-3 text-primary" strokeWidth={2.4} />
                  {r.detail}
                </span>
              )}
            </p>
          </li>
        ))}
      </ShowMore>
    </section>
  )
}
