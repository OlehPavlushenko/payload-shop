// «Відгуки покупців» from the shop's real reviews (the reviews wall with source «Відгуки з магазину»): a slider
// (shared/SliderSection, arrows in the heading row, swipe on phones) beside a green summary card that stays put —
// the average, stars and how many reviews (desktop: the left quarter, full height; phones: a compact strip above
// the slider) — and the sliding review cards: the buyer's photo (badge
// «Фото покупця») or the product's photo on beige, stars, the text (5 lines), the name with «Перевірена покупка»,
// and a link to the product. Server component; uses lib/reviewsWall.server, components/Media, lucide icons.
import { BadgeCheck, Camera, Star } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Media } from '@/components/Media'
import { pluralUk } from '@/lib/plural'
import { getShopReviews, type WallReview } from '@/lib/reviewsWall.server'

import { SliderSection } from '../shared/SliderSection'
import { sizedImage, sizedSrcSet } from '@/utilities/sizedImage'

// Five stars filled to the rating (4,6 → four and three fifths): a faint row, the gold row clipped over it
export function Stars({ value, className = 'size-3.5' }: { value: number; className?: string }) {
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
      {row('text-current opacity-25')}
      <span
        className="absolute inset-y-0 left-0 flex gap-0.5 overflow-hidden"
        style={{ width: `${Math.max(0, Math.min(100, (value / 5) * 100))}%` }}
      >
        {row('text-[#e0a526]')}
      </span>
    </span>
  )
}

/** `note`: a pill on the photo (a typed-in review's detail: «Перевірений покупець», «Приклад відгуку»). */
export function ReviewCard({ r, note }: { r: WallReview; note?: string | null }) {
  const href = r.product ? `/products/${r.product.slug}#reviews` : null
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[calc(var(--radius)*1.6)] border bg-card">
      <div className="relative aspect-4/3 shrink-0 overflow-hidden bg-secondary">
        {r.photo ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- buyers' photos come from the protected review-photos route */}
            <img
              alt={r.photo.alt}
              className="size-full object-cover"
              loading="lazy"
              sizes="(min-width: 640px) 300px, 80vw"
              src={sizedImage(r.photo.url, 640)}
              srcSet={sizedSrcSet(r.photo.url, [384, 640])}
            />
            <span className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 rounded-full bg-card/90 px-2.5 py-1 text-[11px] font-semibold text-heading backdrop-blur-sm">
              <Camera aria-hidden className="size-3" /> Фото покупця
            </span>
          </>
        ) : r.product?.image ? (
          <Media
            fill
            imgClassName="object-cover"
            resource={r.product.image}
            size="(min-width: 1024px) 25vw, 80vw"
          />
        ) : null}
        {note && (
          <span className="absolute bottom-2.5 left-2.5 rounded-full bg-card/90 px-2.5 py-1 text-[11px] font-semibold text-heading backdrop-blur-sm">
            {note}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-4 md:p-5">
        <Stars value={r.rating} />
        <blockquote className="line-clamp-5 text-[15px] leading-6 text-foreground">
          {r.text}
        </blockquote>
        <div className="mt-auto grid gap-1 pt-2">
          <p className="flex flex-wrap items-center gap-x-2 text-sm">
            <span className="font-semibold text-heading">{r.name}</span>
            {r.verified && (
              <span className="inline-flex items-center gap-1 text-[13px] text-primary">
                <BadgeCheck aria-hidden className="size-3.5" /> Перевірена покупка
              </span>
            )}
          </p>
          {href && r.product && (
            <Link
              className="truncate text-[13px] text-muted-foreground underline-offset-4 hover:text-heading hover:underline"
              href={href}
            >
              {r.product.title}
            </Link>
          )}
        </div>
      </div>
    </article>
  )
}

export async function ShopReviews({
  eyebrow,
  heading,
  limit,
}: {
  eyebrow?: string | null
  heading?: string | null
  limit?: number | null
}) {
  const { avg, count, items } = await getShopReviews(Math.min(16, Math.max(3, limit ?? 8)))
  if (!items.length) return null
  const score = avg.toFixed(1).replace('.', ',')
  return (
    <section className="container">
      <SliderSection
        eyebrow={eyebrow}
        heading={heading || 'Що кажуть покупці'}
        fixed={
          <div className="flex items-center gap-4 rounded-[calc(var(--radius)*1.6)] bg-primary px-5 py-4 text-primary-foreground lg:h-full lg:flex-col lg:items-stretch lg:justify-between lg:gap-6 lg:p-7">
            <div className="flex items-center gap-4 lg:grid lg:gap-3">
              <p className="text-[40px] leading-none font-bold tracking-tight lg:text-[64px]">
                {score}
              </p>
              <div className="grid gap-1.5 lg:gap-3">
                <Stars className="size-4 lg:size-5" value={avg} />
                <p className="text-sm lg:text-base">
                  {count} {pluralUk(count, ['відгук', 'відгуки', 'відгуків'])} покупців
                </p>
              </div>
            </div>
            <p className="text-sm leading-6 text-primary-foreground max-lg:hidden">
              Відгуки публікуємо після перевірки. Позначка «Перевірена покупка» — у тих, хто справді
              замовляв товар.
            </p>
          </div>
        }
        itemClassName="basis-[80%] sm:basis-1/2 lg:basis-1/3"
        label="Відгуки покупців"
      >
        {items.map((r) => (
          <ReviewCard key={r.id} r={r} />
        ))}
      </SliderSection>
    </section>
  )
}
