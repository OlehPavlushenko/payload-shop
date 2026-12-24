// The two non-product tiles of the «Бенто» product list (./Component): a buyer's review (beige, stars, the quote,
// a short quote larger, the buyer's photo as an avatar, «Перевірена покупка», the product it is about) and a muted looping video over its
// poster (shared/BackgroundVideo: no video for reduced motion or Data Saver) with a caption and a link to the
// product. Both fill their grid cell, so they match the product cards beside them. Server components; uses
// components/Media, lib/reviewsWall.server types, lucide icons.
import { BadgeCheck, Play, Quote, Star } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Media } from '@/components/Media'
import type { WallReview } from '@/lib/reviewsWall.server'
import type { Media as MediaDoc } from '@/payload-types'

import { BackgroundVideo } from '../shared/BackgroundVideo'
import { sizedImage } from '@/utilities/sizedImage'

const TILE = 'relative flex h-full min-h-60 flex-col overflow-hidden rounded-lg'

export function ReviewTile({ review }: { review: WallReview }) {
  const href = review.product ? `/products/${review.product.slug}#reviews` : null
  return (
    <article className={`${TILE} gap-3 bg-secondary p-4 md:p-6`}>
      <div className="flex items-center justify-between gap-2">
        <span aria-label={`Оцінка ${review.rating} з 5`} className="flex gap-0.5" role="img">
          {Array.from({ length: 5 }, (_, i) => (
            <Star
              aria-hidden
              className={`size-3.5 md:size-4 ${i < review.rating ? 'text-[#e0a526]' : 'text-heading opacity-20'}`}
              fill="currentColor"
              key={i}
              strokeWidth={0}
            />
          ))}
        </span>
        <Quote
          aria-hidden
          className="size-6 text-primary/40 max-md:hidden"
          fill="currentColor"
          strokeWidth={0}
        />
      </div>
      {/* A short quote reads as a pull quote (larger on desktop), a long one stays at body size */}
      <blockquote
        className={`line-clamp-5 text-sm leading-6 text-heading md:line-clamp-6 ${
          review.text.length < 110
            ? 'md:text-lg md:leading-7 md:font-medium lg:text-2xl lg:leading-9 lg:tracking-[-0.01em]'
            : 'md:text-base md:leading-7 lg:text-lg lg:leading-8'
        }`}
      >
        {review.text}
      </blockquote>
      <div className="mt-auto flex items-center gap-2 lg:gap-3">
        {review.photo && (
          // eslint-disable-next-line @next/next/no-img-element -- buyers' photos come from the protected review-photos route
          <img
            alt={review.photo.alt}
            className="size-10 shrink-0 rounded-full object-cover max-md:hidden"
            loading="lazy"
            src={sizedImage(review.photo.url, 96)}
          />
        )}
        <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)] gap-0.5">
          <p className="truncate text-sm font-semibold text-heading">{review.name}</p>
          {review.verified && (
            // Small and tight below lg: the narrow tile (126 px inside at 360) holds the whole phrase
            <p className="flex min-w-0 items-center gap-0.5 text-[11px] leading-4 tracking-tight text-(--brand-ink) lg:gap-1 lg:text-xs lg:tracking-normal">
              <BadgeCheck aria-hidden className="size-3 shrink-0 lg:size-3.5" />
              <span className="truncate">Перевірена покупка</span>
            </p>
          )}
          {href && review.product && (
            <Link
              className="truncate text-xs text-muted-foreground underline-offset-4 hover:text-heading hover:underline max-md:hidden"
              href={href}
            >
              про {review.product.title}
            </Link>
          )}
        </div>
      </div>
    </article>
  )
}

export function VideoTile({
  video,
  poster,
  title,
  product,
}: {
  video: MediaDoc
  poster: MediaDoc | null
  title?: string | null
  product: { title: string; slug: string } | null
}) {
  const body = (
    <>
      {poster && (
        <Media
          fill
          imgClassName="object-cover"
          resource={poster}
          size="(min-width: 1024px) 25vw, 50vw"
        />
      )}
      <BackgroundVideo poster={poster?.url ?? undefined} src={video.url!} />
      <span
        aria-hidden
        className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent"
      />
      <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-heading backdrop-blur md:text-xs">
        <Play aria-hidden className="size-3 fill-current" /> Відео
      </span>
      <span className="relative mt-auto grid gap-1 p-4 text-white md:p-5">
        {title && (
          <span className="text-sm leading-5 font-semibold md:text-lg md:leading-6">{title}</span>
        )}
        {product && (
          <span className="line-clamp-1 text-xs text-white/80 group-hover:underline md:text-sm">
            {product.title} →
          </span>
        )}
      </span>
    </>
  )
  return product ? (
    <Link className={`group ${TILE} bg-heading`} href={`/products/${product.slug}`}>
      {body}
    </Link>
  ) : (
    <div className={`${TILE} bg-heading`}>{body}</div>
  )
}
