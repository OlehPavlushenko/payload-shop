// «Відгуки покупців» from the shop's real reviews (the reviews wall with source «Відгуки з магазину»): a slider
// (shared/SliderSection, arrows in the heading row, swipe on phones) that opens with a green summary card — the
// average, stars and how many reviews (narrower on phones, so the first review shows beside it) — then the review cards: the buyer's photo (badge
// «Фото покупця») or the product's photo on beige, stars, the text (5 lines), the name with «Перевірена покупка»,
// and a link to the product. Server component; uses lib/reviewsWall.server, components/Media, lucide icons.
import { BadgeCheck, Camera, Star } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Media } from '@/components/Media'
import { pluralUk } from '@/lib/plural'
import { getShopReviews, type WallReview } from '@/lib/reviewsWall.server'

import { SliderSection } from '../shared/SliderSection'

function Stars({ value, className = 'size-3.5' }: { value: number; className?: string }) {
  return (
    <span aria-label={`Оцінка ${value} з 5`} className="flex gap-0.5" role="img">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          aria-hidden
          className={`${className} ${i < Math.round(value) ? 'text-[#e0a526]' : 'text-current opacity-25'}`}
          fill="currentColor"
          key={i}
          strokeWidth={0}
        />
      ))}
    </span>
  )
}

function ReviewCard({ r }: { r: WallReview }) {
  const href = r.product ? `/products/${r.product.slug}#reviews` : null
  return (
    <article className="flex h-full flex-col overflow-hidden rounded-[calc(var(--radius)*1.6)] border bg-card">
      <div className="relative aspect-[4/3] shrink-0 overflow-hidden bg-secondary">
        {r.photo ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- buyers' photos come from the protected review-photos route */}
            <img
              alt={r.photo.alt}
              className="size-full object-cover"
              loading="lazy"
              src={r.photo.url}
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
        firstItemClassName="basis-[46%] sm:basis-1/2 lg:basis-1/4"
        itemClassName="basis-[80%] sm:basis-1/2 lg:basis-1/4"
        label="Відгуки покупців"
      >
        {[
          <div
            className="flex h-full flex-col justify-between gap-6 rounded-[calc(var(--radius)*1.6)] bg-primary p-5 text-primary-foreground md:p-7"
            key="summary"
          >
            <div className="grid gap-3">
              <p className="text-[44px] leading-none font-bold tracking-tight md:text-[64px]">
                {score}
              </p>
              <Stars className="size-4 md:size-5" value={avg} />
              <p className="text-sm md:text-base">
                {count} {pluralUk(count, ['відгук', 'відгуки', 'відгуків'])} покупців
              </p>
            </div>
            <p className="text-sm leading-6 text-primary-foreground/80 max-sm:hidden">
              Відгуки публікуємо після перевірки. Позначка «Перевірена покупка» — у тих, хто справді
              замовляв товар.
            </p>
          </div>,
          ...items.map((r) => <ReviewCard key={r.id} r={r} />),
        ]}
      </SliderSection>
    </section>
  )
}
