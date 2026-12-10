// «Відгуки» on the product page (server component, #reviews): the average with stars and how many, bars of how
// many gave 5…1 stars, «Написати відгук» (WriteReview → ReviewForm on demand); then the approved reviews, newest first, with buyers'
// photos (./ReviewsList: «Фото покупців», «З фото», a large view). No reviews yet → an invitation to be the first.
// Uses the Payload Local API (approved only), Stars, WriteReview; pluralUk.
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import React from 'react'

import { cn } from '@/utilities/cn'
import { pluralUk } from '@/lib/plural'

import { WriteReview } from './WriteReview'
import { ReviewsList, type ReviewItem } from './ReviewsList'
import { Stars } from './Stars'

export async function ProductReviews({ productId, title }: { productId: number; title: string }) {
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'reviews',
    where: { and: [{ product: { equals: productId } }, { status: { equals: 'approved' } }] },
    sort: '-createdAt',
    limit: 200,
    depth: 1,
    overrideAccess: true,
    select: {
      name: true,
      rating: true,
      text: true,
      reply: true,
      verified: true,
      createdAt: true,
      photos: true,
    },
  })
  const items: ReviewItem[] = docs.map((r) => ({
    id: r.id,
    name: r.name,
    rating: r.rating ?? 0,
    text: r.text,
    reply: r.reply,
    verified: r.verified,
    createdAt: r.createdAt,
    photos: (r.photos ?? []).flatMap((p) => {
      const ph = p.photo
      return ph && typeof ph === 'object' && ph.url
        ? [{ url: ph.url, alt: ph.alt || 'Фото покупця' }]
        : []
    }),
  }))
  const count = docs.length
  const avg = count ? docs.reduce((s, r) => s + (r.rating ?? 0), 0) / count : 0
  const bars = [5, 4, 3, 2, 1].map((n) => ({ n, c: docs.filter((r) => r.rating === n).length }))

  return (
    <section className="sec" data-section="reviews" id="reviews">
      {/* No reviews yet: one column (an empty right half sat beside a narrow text column) */}
      <div
        className={cn(
          'container grid gap-8',
          count > 0 && 'lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-14',
        )}
      >
        <div
          className={cn(
            'flex flex-col gap-4 lg:sticky lg:top-28 lg:self-start',
            count === 0 && 'max-w-2xl',
          )}
        >
          <h2 className="font-heading text-[clamp(1.8rem,1.2vw+1.4rem,2.4rem)] font-bold text-heading">
            Відгуки
          </h2>
          {count > 0 ? (
            <>
              <div className="flex items-center gap-4">
                <span className="font-heading text-5xl font-bold text-heading tabular-nums">
                  {avg.toLocaleString('uk-UA', { maximumFractionDigits: 1 })}
                </span>
                <span className="flex flex-col gap-1">
                  <Stars size={20} value={avg} />
                  <span className="text-sm text-muted-foreground">
                    {count} {pluralUk(count, ['відгук', 'відгуки', 'відгуків'])}
                  </span>
                </span>
              </div>
              <ul className="flex flex-col gap-1.5">
                {bars.map((b) => (
                  <li
                    className="grid grid-cols-[3.2rem_1fr_2rem] items-center gap-2 text-sm"
                    key={b.n}
                  >
                    <span className="text-muted-foreground">{b.n} ★</span>
                    <span className="h-2 overflow-hidden rounded-full bg-muted">
                      <span
                        className="block h-full rounded-full bg-amber-400"
                        style={{ width: `${(b.c / count) * 100}%` }}
                      />
                    </span>
                    <span className="text-right text-muted-foreground tabular-nums">{b.c}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="max-w-xl text-muted-foreground">
              Ще ніхто не залишив відгук. Будьте першим — це допоможе іншим покупцям.
            </p>
          )}
          <div>
            <WriteReview productId={productId} productTitle={title} />
          </div>
        </div>

        {count > 0 && <ReviewsList reviews={items} />}
      </div>
    </section>
  )
}
