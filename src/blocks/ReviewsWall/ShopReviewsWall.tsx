// The shop's real reviews as a page (the reviews wall with source «Відгуки з магазину — стіною», used on «Відгуки
// про нас»): a summary card — the average large with stars and «N відгуків», bars for 5…1 stars, the share of
// verified purchases and a row of buyers' photos — then the reviews in a masonry wall (CSS columns): the buyer's
// photo on top when there is one, stars, the text, the name with «Перевірена покупка» and the product as a small
// chip with its photo (link to its reviews). Phones show 4 with «Показати ще» (./ShowMore). Server component; uses
// lib/reviewsWall.server, components/Media, ../shared/SectionIntro, lucide icons.
import { BadgeCheck, Star } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Media } from '@/components/Media'
import { pluralUk } from '@/lib/plural'
import { getShopReviews, type WallReview } from '@/lib/reviewsWall.server'

import { SectionIntro } from '../shared/SectionIntro'
import { ShowMore } from './ShowMore'
import { sizedImage } from '@/utilities/sizedImage'

// Five stars filled to the rating (4,6 → four and three fifths): a faint row, the gold row clipped over it
function Stars({ value, className = 'size-3.5' }: { value: number; className?: string }) {
  const row = (cls: string) =>
    Array.from({ length: 5 }, (_, i) => (
      <Star
        aria-hidden
        className={`${className} shrink-0 ${cls}`}
        fill="currentColor"
        key={i}
        strokeWidth={0}
      />
    ))
  return (
    <span
      aria-label={`Оцінка ${value.toLocaleString('uk-UA')} з 5`}
      className="relative flex w-fit gap-0.5"
      role="img"
    >
      {row('text-border')}
      <span
        className="absolute inset-y-0 left-0 flex gap-0.5 overflow-hidden"
        style={{ width: `${Math.max(0, Math.min(100, (value / 5) * 100))}%` }}
      >
        {row('text-[#e0a526]')}
      </span>
    </span>
  )
}

// data-more (from ./ShowMore): hidden on phones until «Показати ще»
function Card({ r, 'data-more': more }: { r: WallReview; 'data-more'?: string }) {
  return (
    <li
      data-more={more}
      className="mb-4 break-inside-avoid overflow-hidden rounded-[calc(var(--radius)*1.4)] border bg-card data-[more]:max-md:hidden"
    >
      {r.photo && (
        // eslint-disable-next-line @next/next/no-img-element -- buyers' photos come from the protected review-photos route
        <img
          alt={r.photo.alt}
          className="aspect-4/3 w-full object-cover"
          loading="lazy"
          src={sizedImage(r.photo.url, 640)}
        />
      )}
      <div className="grid gap-3 p-5">
        <Stars value={r.rating} />
        <p className="text-[15px] leading-relaxed text-heading">{r.text}</p>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="font-semibold text-heading">{r.name}</span>
          {r.verified && (
            <span className="inline-flex items-center gap-1 text-xs text-primary">
              <BadgeCheck aria-hidden className="size-3.5" /> Перевірена покупка
            </span>
          )}
        </div>
        {r.product && (
          <Link
            className="flex items-center gap-2.5 rounded-(--radius) bg-secondary/70 p-1.5 pr-3 text-xs text-heading transition-colors hover:bg-secondary"
            href={`/products/${r.product.slug}#reviews`}
          >
            <span className="relative size-9 shrink-0 overflow-hidden rounded-[calc(var(--radius)-4px)] bg-muted">
              {r.product.image && (
                <Media fill imgClassName="object-cover" resource={r.product.image} size="36px" />
              )}
            </span>
            <span className="line-clamp-1 font-medium">{r.product.title}</span>
          </Link>
        )}
      </div>
    </li>
  )
}

export async function ShopReviewsWall({
  eyebrow,
  heading,
  text,
  limit,
}: {
  eyebrow?: string | null
  heading?: string | null
  text?: string | null
  limit?: number | null
}) {
  const {
    avg,
    count,
    dist = [],
    verified = 0,
    items,
  } = await getShopReviews(Math.min(16, Math.max(3, limit ?? 16)))
  if (!items.length) return null
  const photos = items.filter((r) => r.photo).slice(0, 5)
  const share = count ? Math.round((verified / count) * 100) : 0

  return (
    <section className="container">
      <div className="mb-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:items-end lg:gap-16">
        <SectionIntro eyebrow={eyebrow} heading={heading} text={text} />
        <div className="grid gap-6 rounded-[calc(var(--radius)*1.6)] bg-secondary p-5 sm:grid-cols-[auto_minmax(0,1fr)] sm:p-6">
          <div className="grid content-start gap-2">
            <p className="font-heading text-[56px] leading-none font-bold tracking-tight text-heading tabular-nums">
              {avg.toFixed(1).replace('.', ',')}
            </p>
            <Stars className="size-4" value={avg} />
            <p className="text-sm text-muted-foreground">
              {count} {pluralUk(count, ['відгук', 'відгуки', 'відгуків'])}
            </p>
          </div>
          <div className="grid content-start gap-3">
            <ul aria-label="Оцінки" className="grid gap-1.5">
              {dist.map((n, i) => (
                <li
                  className="grid grid-cols-[1.75rem_minmax(0,1fr)_1.5rem] items-center gap-2 text-xs text-muted-foreground"
                  key={i}
                >
                  <span className="tabular-nums">{5 - i} ★</span>
                  <span className="h-1.5 overflow-hidden rounded-full bg-card">
                    <span
                      className="block h-full rounded-full bg-[#e0a526]"
                      style={{ width: `${count ? (n / count) * 100 : 0}%` }}
                    />
                  </span>
                  <span className="text-right tabular-nums">{n}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-heading/10 pt-3 text-xs">
              {share > 0 && (
                <span className="inline-flex items-center gap-1.5 font-medium text-heading">
                  <BadgeCheck aria-hidden className="size-4 text-primary" /> {share}% — перевірені
                  покупки
                </span>
              )}
              {photos.length > 0 && (
                <span className="inline-flex items-center gap-2 text-muted-foreground">
                  <span className="flex -space-x-2">
                    {photos.map((r) => (
                      // eslint-disable-next-line @next/next/no-img-element -- buyers' photos (protected route)
                      <img
                        alt=""
                        className="size-7 rounded-full border-2 border-secondary object-cover"
                        key={r.id}
                        loading="lazy"
                        src={sizedImage(r.photo!.url, 64)}
                      />
                    ))}
                  </span>
                  Фото від покупців
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
      <ShowMore step={4} total={items.length}>
        {items.map((r, i) => (
          <Card key={r.id} r={r} {...(i >= 4 ? { 'data-more': '' } : {})} />
        ))}
      </ShowMore>
    </section>
  )
}
