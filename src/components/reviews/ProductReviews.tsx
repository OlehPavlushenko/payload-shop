// «Відгуки» on the product page (server component, #reviews): the average with stars and how many, bars of how
// many gave 5…1 stars, «Написати відгук» (ReviewForm); then the approved reviews, newest first — name,
// «Підтверджена покупка», date, stars, text and the shop's reply. No reviews yet → an invitation to be the first.
// Uses the Payload Local API (approved only), Stars, ReviewForm; pluralUk.
import configPromise from '@payload-config'
import { BadgeCheck } from 'lucide-react'
import { getPayload } from 'payload'
import React from 'react'

import { pluralUk } from '@/lib/plural'

import { ReviewForm } from './ReviewForm'
import { Stars } from './Stars'

export async function ProductReviews({ productId, title }: { productId: number; title: string }) {
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'reviews',
    where: { and: [{ product: { equals: productId } }, { status: { equals: 'approved' } }] },
    sort: '-createdAt',
    limit: 50,
    depth: 0,
    overrideAccess: true,
    select: { name: true, rating: true, text: true, reply: true, verified: true, createdAt: true },
  })
  const count = docs.length
  const avg = count ? docs.reduce((s, r) => s + (r.rating ?? 0), 0) / count : 0
  const bars = [5, 4, 3, 2, 1].map((n) => ({ n, c: docs.filter((r) => r.rating === n).length }))

  return (
    <section className="sec" data-section="reviews" id="reviews">
      <div className="container grid gap-8 lg:grid-cols-[340px_minmax(0,1fr)] lg:gap-14">
        <div className="flex flex-col gap-4 lg:sticky lg:top-28 lg:self-start">
          <h2 className="font-heading text-[clamp(1.8rem,1.2vw+1.4rem,2.4rem)] font-bold text-heading">Відгуки</h2>
          {count > 0 ? (
            <>
              <div className="flex items-center gap-4">
                <span className="font-heading text-5xl font-bold text-heading tabular-nums">{avg.toLocaleString('uk-UA', { maximumFractionDigits: 1 })}</span>
                <span className="flex flex-col gap-1">
                  <Stars size={20} value={avg} />
                  <span className="text-sm text-muted-foreground">
                    {count} {pluralUk(count, ['відгук', 'відгуки', 'відгуків'])}
                  </span>
                </span>
              </div>
              <ul className="flex flex-col gap-1.5">
                {bars.map((b) => (
                  <li className="grid grid-cols-[3.2rem_1fr_2rem] items-center gap-2 text-sm" key={b.n}>
                    <span className="text-muted-foreground">{b.n} ★</span>
                    <span className="h-2 overflow-hidden rounded-full bg-muted">
                      <span className="block h-full rounded-full bg-amber-400" style={{ width: `${(b.c / count) * 100}%` }} />
                    </span>
                    <span className="text-right text-muted-foreground tabular-nums">{b.c}</span>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-muted-foreground">Ще ніхто не залишив відгук. Будьте першим — це допоможе іншим покупцям.</p>
          )}
          <div>
            <ReviewForm productId={productId} productTitle={title} />
          </div>
        </div>

        {count > 0 && (
          <ul className="flex flex-col divide-y divide-border border-y border-border">
            {docs.map((r) => (
              <li className="flex flex-col gap-2 py-6" key={r.id}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <b className="text-heading">{r.name}</b>
                  {r.verified && (
                    <span className="flex items-center gap-1 text-xs font-medium text-primary">
                      <BadgeCheck className="size-4" /> Підтверджена покупка
                    </span>
                  )}
                  <span className="ml-auto text-xs text-muted-foreground">
                    {new Date(r.createdAt).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })}
                  </span>
                </div>
                <Stars value={r.rating ?? 0} />
                <p className="text-[15px] leading-relaxed whitespace-pre-line text-foreground">{r.text}</p>
                {r.reply && (
                  <div className="mt-1 rounded-[var(--radius)] bg-muted px-4 py-3 text-sm">
                    <b className="mb-1 block text-heading">Відповідь магазину</b>
                    <span className="whitespace-pre-line text-muted-foreground">{r.reply}</span>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
