// The published reviews on the product page (client part of ./ProductReviews): «Фото покупців» — a strip of every
// photo buyers attached (tap → a large view with arrows), a «З фото» chip that keeps only reviews with photos, and
// the reviews themselves, 5 at a time («Показати ще»): name, «Підтверджена покупка», date, stars, text, photos, the shop's reply. Uses Stars and
// lucide icons; the large view is a native <dialog>. Photos via sizedImage (the optimizer), all lazy — an eager <img>
// in the closed dialog made React preload a full-size buyer photo at the top of every product page.
'use client'

import { BadgeCheck, ChevronLeft, ChevronRight, X } from 'lucide-react'
import React, { useRef, useState } from 'react'

import { pluralUk } from '@/lib/plural'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'

import { Stars } from './Stars'

export type ReviewItem = {
  id: number
  name: string
  rating: number
  text: string
  reply?: string | null
  verified?: boolean | null
  createdAt: string
  photos: { url: string; alt: string }[]
}

const PAGE = 5

export function ReviewsList({ reviews }: { reviews: ReviewItem[] }) {
  const [onlyPhotos, setOnlyPhotos] = useState(false)
  const all = reviews.flatMap((r) => r.photos.map((p) => ({ ...p, by: r.name })))
  const withPhotos = reviews.filter((r) => r.photos.length).length
  const matching = onlyPhotos ? reviews.filter((r) => r.photos.length) : reviews
  // Reviews come in batches of PAGE: «Показати ще 5 відгуків (залишилось N)»; the «З фото» chip starts over
  const [count, setCount] = useState(PAGE)
  const shown = matching.slice(0, count)
  const left = matching.length - shown.length
  const dialog = useRef<HTMLDialogElement>(null)
  const [at, setAt] = useState(0)
  const open = (url: string) => {
    setAt(
      Math.max(
        0,
        all.findIndex((p) => p.url === url),
      ),
    )
    dialog.current?.showModal()
  }
  const step = (d: number) => setAt((i) => (i + d + all.length) % all.length)

  return (
    <div className="flex min-w-0 flex-col gap-5">
      {all.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-semibold text-heading">Фото покупців</h3>
            <button
              aria-pressed={onlyPhotos}
              className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors',
                onlyPhotos
                  ? 'border-heading bg-heading text-background'
                  : 'bg-card text-heading hover:border-heading',
              )}
              onClick={() => {
                setOnlyPhotos(!onlyPhotos)
                setCount(PAGE)
              }}
              type="button"
            >
              З фото
              <span
                className={cn(
                  'text-[11px] tabular-nums',
                  onlyPhotos ? 'opacity-70' : 'text-muted-foreground',
                )}
              >
                {withPhotos}
              </span>
              {onlyPhotos && <X aria-hidden className="size-3.5" />}
            </button>
          </div>
          <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-thin">
            {all.map((p) => (
              <li className="shrink-0" key={p.url}>
                <button
                  aria-label={`Відкрити фото від ${p.by}`}
                  className="block size-20 overflow-hidden rounded-(--radius) bg-muted transition-shadow hover:ring-2 hover:ring-primary/40 md:size-24"
                  onClick={() => open(p.url)}
                  type="button"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    alt={p.alt}
                    className="size-full object-cover transition-transform hover:scale-105"
                    loading="lazy"
                    src={sizedImage(p.url, 256)}
                  />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <ul className="flex flex-col divide-y divide-border border-y border-border">
        {shown.map((r) => (
          <li className="flex flex-col gap-2 py-6" key={r.id}>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <b className="text-heading">{r.name}</b>
              {r.verified && (
                <span className="flex items-center gap-1 text-xs font-medium text-primary">
                  <BadgeCheck className="size-4" /> Підтверджена покупка
                </span>
              )}
              <span className="ml-auto text-xs text-muted-foreground">
                {new Date(r.createdAt).toLocaleDateString('uk-UA', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </span>
            </div>
            <Stars value={r.rating} />
            <p className="text-[15px] leading-relaxed whitespace-pre-line text-foreground">
              {r.text}
            </p>
            {r.photos.length > 0 && (
              <div className="flex gap-2 pt-1">
                {r.photos.map((p) => (
                  <button
                    aria-label="Відкрити фото"
                    className="size-16 overflow-hidden rounded-(--radius) bg-muted transition-shadow hover:ring-2 hover:ring-primary/40"
                    key={p.url}
                    onClick={() => open(p.url)}
                    type="button"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      alt={p.alt}
                      className="size-full object-cover"
                      loading="lazy"
                      src={sizedImage(p.url, 128)}
                    />
                  </button>
                ))}
              </div>
            )}
            {r.reply && (
              <div className="mt-1 rounded-(--radius) bg-muted px-4 py-3 text-sm">
                <b className="mb-1 block text-heading">Відповідь магазину</b>
                <span className="whitespace-pre-line text-muted-foreground">{r.reply}</span>
              </div>
            )}
          </li>
        ))}
      </ul>
      {left > 0 && (
        <button
          className="mx-auto rounded-full border border-border px-6 py-3 font-semibold text-heading transition-colors hover:border-heading"
          onClick={() => setCount((c) => c + PAGE)}
          type="button"
        >
          Показати ще {Math.min(PAGE, left)}{' '}
          {pluralUk(Math.min(PAGE, left), ['відгук', 'відгуки', 'відгуків'])} (залишилось {left})
        </button>
      )}

      <dialog
        aria-label="Фото покупця"
        className="m-auto max-h-[92dvh] w-[min(92vw,900px)] overflow-hidden rounded-2xl bg-black p-0 backdrop:bg-black/70"
        onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') step(1)
          if (e.key === 'ArrowLeft') step(-1)
        }}
        ref={dialog}
      >
        {all[at] && (
          <div className="relative grid place-items-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt={all[at].alt}
              className="max-h-[86dvh] w-full object-contain"
              loading="lazy"
              src={sizedImage(all[at].url, 828)}
            />
            <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1 text-xs text-white">
              {all[at].by} · {at + 1} / {all.length}
            </span>
            <button
              aria-label="Закрити"
              className="absolute top-3 right-3 flex size-10 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/85"
              onClick={() => dialog.current?.close()}
              type="button"
            >
              <X className="size-5" />
            </button>
            {all.length > 1 && (
              <>
                <button
                  aria-label="Попереднє фото"
                  className="absolute top-1/2 left-3 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/85"
                  onClick={() => step(-1)}
                  type="button"
                >
                  <ChevronLeft className="size-5" />
                </button>
                <button
                  aria-label="Наступне фото"
                  className="absolute top-1/2 right-3 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white transition-colors hover:bg-black/85"
                  onClick={() => step(1)}
                  type="button"
                >
                  <ChevronRight className="size-5" />
                </button>
              </>
            )}
          </div>
        )}
      </dialog>
    </div>
  )
}
