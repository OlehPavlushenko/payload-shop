// «Як вам покупка?» (client): the «Відгук після отримання» page body — the order's products as cards, each with five
// stars; a tap on a star opens the review dialog (ReviewForm with the order's signed reference, the buyer's name and
// that rating), a sent one turns into «Ваша оцінка ★★★★☆ · Дякуємо!» in the same row height (no jump). A note on the
// photo reward when the shop gives one. Data from lib/reviewAsk.server reviewPagePayload. Uses Stars-like lucide
// icons, next/image-free <img> (the shop's media URLs), ReviewForm.
'use client'

import { Camera, Check, Star } from 'lucide-react'
import Link from 'next/link'
import React, { useState } from 'react'

import { ReviewForm } from '@/components/reviews/ReviewForm'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'

type Item = { id: number; title: string; slug: string; image: string | null; rated: number | null }

export function OrderReview({
  refKey,
  orderNumber,
  name,
  items,
  reward,
}: {
  refKey: string
  orderNumber: number
  name: string
  items: Item[]
  reward: string | null
}) {
  const [rated, setRated] = useState<Record<number, number>>(() =>
    Object.fromEntries(items.filter((i) => i.rated).map((i) => [i.id, i.rated!])),
  )
  const [open, setOpen] = useState<{ id: number; rating: number } | null>(null)
  const [hover, setHover] = useState<{ id: number; n: number } | null>(null)
  const left = items.filter((i) => !rated[i.id]).length

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <header className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">Замовлення №{orderNumber}</p>
        <h1 className="font-heading text-3xl font-bold text-balance text-heading md:text-4xl">
          {name ? (
            <>
              <span className="whitespace-nowrap">{name},</span>{' '}
              <span className="whitespace-nowrap">як вам</span> покупка?
            </>
          ) : (
            'Як вам покупка?'
          )}
        </h1>
        <p className="text-muted-foreground">
          Оцініть товари — це хвилина, а іншим покупцям допоможе з вибором.
        </p>
      </header>

      {reward && (
        <div className="flex items-center gap-3 rounded-2xl border border-primary/25 bg-card p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Camera aria-hidden className="size-5" strokeWidth={1.8} />
          </span>
          <p className="text-sm">
            <b className="font-semibold">{reward}.</b> Додайте фото до відгуку — надішлемо
            одноразовий код, щойно його опублікуємо.
          </p>
        </div>
      )}

      <ul className="flex flex-col gap-3">
        {items.map((item) => {
          const mine = rated[item.id]
          const shown = hover?.id === item.id ? hover.n : 0
          return (
            <li
              className="flex items-center gap-4 rounded-2xl bg-card p-3 pr-4 sm:p-4"
              key={item.id}
            >
              <Link
                className="size-16 shrink-0 overflow-hidden rounded-xl bg-muted sm:size-20"
                href={`/products/${item.slug}`}
              >
                {item.image && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt=""
                    className="size-full object-contain"
                    loading="lazy"
                    src={sizedImage(item.image, 256)}
                  />
                )}
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Link
                  className="line-clamp-2 text-sm font-medium hover:underline sm:text-base"
                  href={`/products/${item.slug}`}
                >
                  {item.title}
                </Link>
                {mine ? (
                  <p className="flex h-10 items-center gap-2 text-sm text-muted-foreground">
                    <span aria-label={`Ваша оцінка: ${mine} з 5`} className="flex" role="img">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          aria-hidden
                          className={cn(
                            'size-4',
                            n <= mine
                              ? 'fill-amber-400 text-amber-400'
                              : 'fill-muted text-muted-foreground/40',
                          )}
                          key={n}
                          strokeWidth={1.5}
                        />
                      ))}
                    </span>
                    <span className="flex items-center gap-1 text-primary">
                      <Check aria-hidden className="size-4" strokeWidth={2.5} />
                      Дякуємо!
                    </span>
                  </p>
                ) : (
                  <div
                    aria-label={`Оцініть «${item.title}»`}
                    className="-ml-1.5 flex h-10 items-center"
                    onMouseLeave={() => setHover(null)}
                    role="group"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <button
                        aria-label={`${n} з 5`}
                        className="flex size-10 items-center justify-center rounded-md focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
                        key={n}
                        onClick={() => setOpen({ id: item.id, rating: n })}
                        onMouseEnter={() => setHover({ id: item.id, n })}
                        type="button"
                      >
                        <Star
                          aria-hidden
                          className={cn(
                            'size-7',
                            n <= shown
                              ? 'fill-amber-400 text-amber-400'
                              : 'fill-muted text-muted-foreground/40',
                          )}
                          strokeWidth={1.5}
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <ReviewForm
                defaultName={name}
                initialRating={open?.id === item.id ? open.rating : 0}
                noTrigger
                onOpenChange={(o) => !o && setOpen(null)}
                onSent={(r) => setRated((all) => ({ ...all, [item.id]: r }))}
                open={open?.id === item.id}
                orderRef={refKey}
                productId={item.id}
                productTitle={item.title}
              />
            </li>
          )
        })}
      </ul>

      <p aria-live="polite" className="-mt-3 min-h-5 text-center text-sm text-muted-foreground">
        {left === 0 ? 'Усе оцінено — дякуємо! Відгуки з’являться на сайті після перевірки.' : ''}
      </p>
    </div>
  )
}
