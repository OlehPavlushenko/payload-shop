// «Відео» (client): shoppable videos in two formats.
// - «vertical» (Reels / TikTok): 9:16 cards in a snap-scrolling row (5 on wide screens, ~1.6 on phones), the title
//   and product over the video. «wide» (ordinary 16:9 films): 3 light cards per row (~1.15 on phones), the video
//   on top with a «Дивитися» chip, the title, caption and product on the card under it — no dark overlay.
// - Row: the heading, arrows on desktop. A vertical card plays muted on a loop only while it is in view
//   (IntersectionObserver), a wide one only under the mouse (its poster otherwise); never with prefers-reduced-motion; a poster-only item gets a slow zoom. On the card: a play badge, the title and a mini
//   product card (photo, title, price, «+» into the cart — products with variants open their page).
// - Viewer (./Viewer: native <dialog>, Esc closes, focus stays inside): the video with sound (toggle), a progress bar,
//   «2 / 6», the caption and the product card with «У кошик» / «Детальніше»; prev / next by the side arrows,
//   ←/→/↑/↓ keys, a swipe in any direction (down on the first… closes), the end of a video goes to the next one.
//   «wide»: the bar on top, the 16:9 video, the caption and product under it (fits the screen height).
// Fixed aspect boxes everywhere, so nothing jumps. Uses the ecommerce plugin's useCart, Cart/cartDrawer
// (announceCartAdd), lib/analytics, formatUAH, next/link and lucide icons.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { ChevronLeft, ChevronRight, Play, Plus, Check } from 'lucide-react'
import Link from 'next/link'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import { announceCartAdd } from '@/components/Cart/cartDrawer'
import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'

import { Eyebrow } from '../shared/SectionIntro'
import { Accent, plainText } from '@/components/Accent'
import { sizedImage, sizedSrcSet } from '@/utilities/sizedImage'

import { reducedMotion, type ShortVideo, type ShortVideoProduct } from './kit'
import { Viewer } from './Viewer'

export type { ShortVideo, ShortVideoProduct } from './kit'

// The slow zoom of a poster-only item (row and viewer)
const KEYFRAMES =
  '@keyframes sv-zoom{from{transform:scale(1)}to{transform:scale(1.12) translateY(-2%)}}'

export function ShortVideosClient({
  videos,
  eyebrow,
  heading,
  text,
  format = 'vertical',
}: {
  videos: ShortVideo[]
  eyebrow?: string | null
  heading?: string | null
  text?: string | null
  format?: 'vertical' | 'wide'
}) {
  const wide = format === 'wide'
  const row = useRef<HTMLUListElement>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const [open, setOpen] = useState<number | null>(null)
  const [edges, setEdges] = useState({ start: true, end: false })

  const updateEdges = useCallback(() => {
    const el = row.current
    if (!el) return
    setEdges({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth > el.scrollWidth - 8 })
  }, [])
  useEffect(() => {
    updateEdges()
    window.addEventListener('resize', updateEdges)
    return () => window.removeEventListener('resize', updateEdges)
  }, [updateEdges])

  const scrollBy = (dir: 1 | -1) => {
    const el = row.current
    const card = el?.querySelector('li')
    if (!el || !card) return
    el.scrollBy({
      left: dir * (card.clientWidth + 16) * 2,
      behavior: reducedMotion() ? 'auto' : 'smooth',
    })
  }

  const show = (i: number) => {
    setOpen(i)
    dialog.current?.showModal()
  }
  const close = useCallback(() => {
    dialog.current?.close()
    setOpen(null)
  }, [])

  return (
    <>
      <style>{KEYFRAMES}</style>
      <div className="mb-5 flex items-end justify-between gap-4">
        <div className="min-w-0">
          {eyebrow && <Eyebrow className="mb-2.5">{eyebrow}</Eyebrow>}
          {heading && (
            <h2 className="sec-title text-heading">
              <Accent text={heading} />
            </h2>
          )}
          {text && <p className="mt-1.5 text-muted-foreground">{text}</p>}
        </div>
        <div className="hidden shrink-0 gap-2 md:flex">
          <button
            aria-label="Попередні відео"
            className="grid size-10 place-items-center rounded-full border bg-card text-heading transition-colors hover:border-primary hover:text-primary disabled:opacity-40"
            disabled={edges.start}
            onClick={() => scrollBy(-1)}
            type="button"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            aria-label="Наступні відео"
            className="grid size-10 place-items-center rounded-full border bg-card text-heading transition-colors hover:border-primary hover:text-primary disabled:opacity-40"
            disabled={edges.end}
            onClick={() => scrollBy(1)}
            type="button"
          >
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>

      <ul
        aria-label={plainText(heading) || 'Відео'}
        className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-1 scrollbar-none md:mx-0 md:scroll-px-0 md:px-0 [&::-webkit-scrollbar]:hidden"
        onScroll={updateEdges}
        ref={row}
      >
        {videos.map((v, i) => (
          <Card key={v.id} onOpen={() => show(i)} v={v} wide={wide} />
        ))}
      </ul>

      <dialog
        aria-label="Відео"
        className={cn(
          'm-0 h-dvh max-h-none w-screen max-w-none p-0 backdrop:bg-black/90',
          wide ? 'bg-[#0d120e]/95' : 'bg-transparent',
        )}
        onCancel={(e) => {
          e.preventDefault()
          close()
        }}
        onClick={(e) => e.target === e.currentTarget && close()}
        ref={dialog}
      >
        {open !== null && (
          <Viewer index={open} onClose={close} onIndex={setOpen} videos={videos} wide={wide} />
        )}
      </dialog>
    </>
  )
}

/** One card of the row: plays muted while at least 60% of it is visible. */
function Card({ v, onOpen, wide }: { v: ShortVideo; onOpen: () => void; wide: boolean }) {
  const box = useRef<HTMLLIElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [inView, setInView] = useState(false)

  useEffect(() => {
    const el = box.current
    if (!el) return
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.6 })
    io.observe(el)
    return () => io.disconnect()
  }, [])
  useEffect(() => {
    const el = video.current
    if (!el) return
    // Wide films are long (and open with brand titles): the card shows its poster and plays only under the mouse
    if (inView && !wide && !reducedMotion()) el.play().catch(() => {})
    else el.pause()
  }, [inView, wide])
  const hover = (on: boolean) => {
    const el = video.current
    if (!el || !wide || reducedMotion() || !window.matchMedia('(hover: hover)').matches) return
    if (on) el.play().catch(() => {})
    else el.pause()
  }

  // The card video has no poster attribute (a poster is fetched at once, full size, even far down the page): a lazy
  // resized <img> lies under it instead, and the transparent video covers it with its first frame
  const media = v.video ? (
    <>
      {v.poster && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          className="absolute inset-0 size-full object-cover"
          loading="lazy"
          sizes="(min-width: 1024px) 440px, (min-width: 640px) 46vw, 86vw"
          src={sizedImage(v.poster, 640)}
          srcSet={sizedSrcSet(v.poster, [384, 640, 828])}
        />
      )}
      <video
        className="absolute inset-0 size-full object-cover"
        loop
        muted
        playsInline
        preload="none"
        ref={video}
      >
        <source src={v.video.url} type={v.video.type} />
      </video>
    </>
  ) : (
    v.poster && (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        alt=""
        className="absolute inset-0 size-full object-cover motion-reduce:!animate-none"
        loading="lazy"
        src={sizedImage(v.poster, 640)}
        style={{ animation: inView ? 'sv-zoom 9s ease-in-out infinite alternate' : undefined }}
      />
    )
  )

  if (wide)
    return (
      <li
        className="shrink-0 basis-[86%] snap-start sm:basis-[46%] lg:basis-[calc((100%-2*16px)/3)]"
        ref={box}
      >
        <div className="group flex h-full flex-col overflow-hidden rounded-[calc(var(--radius)*1.4)] border bg-card transition-shadow hover:shadow-[0_10px_30px_-18px_rgba(28,42,29,0.35)]">
          <div
            className="relative aspect-video overflow-hidden bg-muted"
            onMouseEnter={() => hover(true)}
            onMouseLeave={() => hover(false)}
          >
            {media}
            <button
              aria-label={`Дивитися: ${v.title}`}
              className="absolute inset-0 z-1 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60 focus-visible:ring-inset"
              onClick={onOpen}
              type="button"
            />
            <span
              aria-hidden
              className="pointer-events-none absolute bottom-3 left-3 z-2 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-heading shadow-sm backdrop-blur transition-transform group-hover:scale-105"
            >
              <Play className="size-3 fill-current" />
              Дивитися
            </span>
          </div>
          <div className="flex flex-1 flex-col p-4">
            <p className="line-clamp-1 font-semibold text-heading">{v.title}</p>
            {v.caption && (
              <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{v.caption}</p>
            )}
            {v.product && (
              <div className="mt-auto pt-3">
                <MiniProduct flat p={v.product} />
              </div>
            )}
          </div>
        </div>
      </li>
    )

  return (
    <li
      className="relative shrink-0 basis-[62%] snap-start sm:basis-[38%] md:basis-[calc((100%-3*16px)/4)] xl:basis-[calc((100%-4*16px)/5)]"
      ref={box}
    >
      <div className="group relative aspect-9/16 overflow-hidden rounded-[calc(var(--radius)*1.4)] bg-muted">
        {media}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/70"
        />
        {/* The whole card opens the viewer; the product card below sits above this button */}
        <button
          aria-label={`Дивитися: ${v.title}`}
          className="absolute inset-0 z-1 rounded-[inherit] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60 focus-visible:ring-inset"
          onClick={onOpen}
          type="button"
        />
        <span
          aria-hidden
          className="pointer-events-none absolute top-3 left-3 z-2 grid size-8 place-items-center rounded-full bg-white/25 text-white backdrop-blur transition-transform group-hover:scale-110"
        >
          <Play className="size-3.5 translate-x-px fill-current" />
        </span>
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-2 grid gap-2">
          <p className="line-clamp-2 text-[15px] leading-snug font-semibold text-white drop-shadow">
            {v.title}
          </p>
          {v.product && <MiniProduct p={v.product} />}
        </div>
      </div>
    </li>
  )
}

/** The product on a card: photo, title, price and «+» (variants → the product page). */
function MiniProduct({ p, flat }: { p: ShortVideoProduct; flat?: boolean }) {
  const { addItem } = useCart()
  const [state, setState] = useState<'idle' | 'adding' | 'done'>('idle')
  const add = async () => {
    setState('adding')
    try {
      await addItem({ product: p.id })
      announceCartAdd({
        productId: p.id,
        title: p.title,
        image: p.image,
        price: p.price,
        quantity: 1,
      })
      setState('done')
      window.setTimeout(() => setState('idle'), 2500)
    } catch {
      setState('idle')
    }
  }
  const sale = !!p.old && p.old > p.price
  return (
    <div
      className={cn(
        'pointer-events-auto flex items-center gap-2 text-heading',
        flat ? 'border-t pt-3' : 'rounded-[14px] bg-white/95 p-1.5 shadow-md backdrop-blur',
      )}
    >
      {p.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          className="size-9 shrink-0 rounded-[10px] object-cover"
          loading="lazy"
          src={sizedImage(p.image, 96)}
        />
      )}
      <Link className="min-w-0 flex-1" href={`/products/${p.slug}`}>
        <span className="line-clamp-1 text-xs font-medium">{p.title}</span>
        <span className={cn('text-xs font-semibold tabular-nums', sale && 'text-sale')}>
          {formatUAH(p.price)}
        </span>
      </Link>
      {p.variants ? (
        <Link
          aria-label={`Обрати варіант: ${p.title}`}
          className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary-hover"
          href={`/products/${p.slug}`}
        >
          <ChevronRight className="size-4" />
        </Link>
      ) : (
        <button
          aria-label={state === 'done' ? 'Додано до кошика' : `У кошик: ${p.title}`}
          className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-70"
          disabled={state !== 'idle'}
          onClick={add}
          type="button"
        >
          {state === 'done' ? <Check className="size-4" /> : <Plus className="size-4" />}
        </button>
      )}
    </div>
  )
}
