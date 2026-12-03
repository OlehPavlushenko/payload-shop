// «Відео» (client): shoppable short videos like Reels / TikTok.
// - Row: the heading, arrows on desktop, vertical 9:16 cards in a snap-scrolling row (5 on wide screens, ~1.6 on
//   phones). A card plays muted on a loop only while it is in view (IntersectionObserver; never with
//   prefers-reduced-motion); a poster-only item gets a slow zoom. On the card: a play badge, the title and a mini
//   product card (photo, title, price, «+» into the cart — products with variants open their page).
// - Viewer (native <dialog>, Esc closes, focus stays inside): the video with sound (toggle), a progress bar,
//   «2 / 6», the caption and the product card with «У кошик» / «Детальніше»; prev / next by the side arrows,
//   ←/→/↑/↓ keys, a swipe in any direction (down on the first… closes), the end of a video goes to the next one.
// Fixed aspect boxes everywhere, so nothing jumps. Uses the ecommerce plugin's useCart, Cart/cartDrawer
// (announceCartAdd), lib/analytics, formatUAH, next/link and lucide icons.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { ChevronLeft, ChevronRight, Play, Plus, Volume2, VolumeX, X, Check } from 'lucide-react'
import Link from 'next/link'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import { announceCartAdd } from '@/components/Cart/cartDrawer'
import { track } from '@/lib/analytics'
import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'

export type ShortVideoProduct = { id: number; title: string; slug: string; price: number; old: number | null; image: string | null; variants: boolean }
export type ShortVideo = {
  id: string
  title: string
  caption: string
  video: { url: string; type: string } | null
  poster: string | null
  product: ShortVideoProduct | null
}

/** Seconds a poster-only item stays in the viewer. */
const POSTER_SECONDS = 8

const reducedMotion = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

// The slow zoom of a poster-only item (row and viewer)
const KEYFRAMES = '@keyframes sv-zoom{from{transform:scale(1)}to{transform:scale(1.12) translateY(-2%)}}'

export function ShortVideosClient({ videos, heading, text }: { videos: ShortVideo[]; heading?: string | null; text?: string | null }) {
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
    el.scrollBy({ left: dir * (card.clientWidth + 16) * 2, behavior: reducedMotion() ? 'auto' : 'smooth' })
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
          {heading && <h2 className="text-2xl font-bold text-heading md:text-3xl">{heading}</h2>}
          {text && <p className="mt-1.5 text-muted-foreground">{text}</p>}
        </div>
        <div className="hidden shrink-0 gap-2 md:flex">
          <button aria-label="Попередні відео" className="grid size-10 place-items-center rounded-full border bg-card text-heading transition-colors hover:border-primary hover:text-primary disabled:opacity-40" disabled={edges.start} onClick={() => scrollBy(-1)} type="button">
            <ChevronLeft className="size-5" />
          </button>
          <button aria-label="Наступні відео" className="grid size-10 place-items-center rounded-full border bg-card text-heading transition-colors hover:border-primary hover:text-primary disabled:opacity-40" disabled={edges.end} onClick={() => scrollBy(1)} type="button">
            <ChevronRight className="size-5" />
          </button>
        </div>
      </div>

      <ul
        aria-label={heading || 'Відео'}
        className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-1 [scrollbar-width:none] md:mx-0 md:scroll-px-0 md:px-0 [&::-webkit-scrollbar]:hidden"
        onScroll={updateEdges}
        ref={row}
      >
        {videos.map((v, i) => (
          <Card key={v.id} onOpen={() => show(i)} v={v} />
        ))}
      </ul>

      <dialog
        aria-label="Відео"
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 backdrop:bg-black/90"
        onCancel={(e) => {
          e.preventDefault()
          close()
        }}
        onClick={(e) => e.target === e.currentTarget && close()}
        ref={dialog}
      >
        {open !== null && <Viewer index={open} onClose={close} onIndex={setOpen} videos={videos} />}
      </dialog>
    </>
  )
}

/** One card of the row: plays muted while at least 60% of it is visible. */
function Card({ v, onOpen }: { v: ShortVideo; onOpen: () => void }) {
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
    if (inView && !reducedMotion()) el.play().catch(() => {})
    else el.pause()
  }, [inView])

  return (
    <li className="relative shrink-0 basis-[62%] snap-start sm:basis-[38%] md:basis-[calc((100%-3*16px)/4)] xl:basis-[calc((100%-4*16px)/5)]" ref={box}>
      <div className="group relative aspect-[9/16] overflow-hidden rounded-[calc(var(--radius)*1.4)] bg-muted">
        {v.video ? (
          <video
            className="absolute inset-0 size-full object-cover"
            loop
            muted
            playsInline
            poster={v.poster ?? undefined}
            preload="none"
            ref={video}
          >
            <source src={v.video.url} type={v.video.type} />
          </video>
        ) : (
          v.poster && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              alt=""
              className="absolute inset-0 size-full object-cover motion-reduce:!animate-none"
              loading="lazy"
              src={v.poster}
              style={{ animation: inView ? 'sv-zoom 9s ease-in-out infinite alternate' : undefined }}
            />
          )
        )}
        <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/70" />
        {/* The whole card opens the viewer; the product card below sits above this button */}
        <button aria-label={`Дивитися: ${v.title}`} className="absolute inset-0 z-[1] rounded-[inherit] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/60 focus-visible:ring-inset" onClick={onOpen} type="button" />
        <span aria-hidden className="pointer-events-none absolute top-3 left-3 z-[2] grid size-8 place-items-center rounded-full bg-white/25 text-white backdrop-blur transition-transform group-hover:scale-110">
          <Play className="size-3.5 translate-x-px fill-current" />
        </span>
        <div className="pointer-events-none absolute inset-x-3 bottom-3 z-[2] grid gap-2">
          <p className="line-clamp-2 text-[15px] leading-snug font-semibold text-white drop-shadow">{v.title}</p>
          {v.product && <MiniProduct p={v.product} />}
        </div>
      </div>
    </li>
  )
}

/** The product on a card: photo, title, price and «+» (variants → the product page). */
function MiniProduct({ p }: { p: ShortVideoProduct }) {
  const { addItem } = useCart()
  const [state, setState] = useState<'idle' | 'adding' | 'done'>('idle')
  const add = async () => {
    setState('adding')
    try {
      await addItem({ product: p.id })
      announceCartAdd({ productId: p.id, title: p.title, image: p.image, price: p.price, quantity: 1 })
      setState('done')
      window.setTimeout(() => setState('idle'), 2500)
    } catch {
      setState('idle')
    }
  }
  const sale = !!p.old && p.old > p.price
  return (
    <div className="pointer-events-auto flex items-center gap-2 rounded-[14px] bg-white/95 p-1.5 text-heading shadow-md backdrop-blur">
      {p.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img alt="" className="size-9 shrink-0 rounded-[10px] object-cover" loading="lazy" src={p.image} />
      )}
      <Link className="min-w-0 flex-1" href={`/products/${p.slug}`}>
        <span className="line-clamp-1 text-xs font-medium">{p.title}</span>
        <span className={cn('text-xs font-semibold tabular-nums', sale && 'text-sale')}>{formatUAH(p.price)}</span>
      </Link>
      {p.variants ? (
        <Link aria-label={`Обрати варіант: ${p.title}`} className="grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-colors hover:bg-primary-hover" href={`/products/${p.slug}`}>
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

function Viewer({ videos, index, onIndex, onClose }: { videos: ShortVideo[]; index: number; onIndex: (i: number) => void; onClose: () => void }) {
  const v = videos[index]
  const video = useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = useState(false)
  const [progress, setProgress] = useState(0)
  const touch = useRef<{ x: number; y: number } | null>(null)

  const go = useCallback(
    (dir: 1 | -1) => {
      const next = index + dir
      if (next >= 0 && next < videos.length) onIndex(next)
    },
    [index, onIndex, videos.length],
  )

  // A new item: from the start; a video plays with sound (the tap allowed it), muted if the browser refuses
  useEffect(() => {
    setProgress(0)
    const el = video.current
    if (el) {
      el.currentTime = 0
      el.muted = muted
      el.play().catch(() => {
        el.muted = true
        setMuted(true)
        el.play().catch(() => {})
      })
      return
    }
    // A poster: a timer drives the bar, then the next one
    if (reducedMotion()) return
    const t0 = performance.now()
    let raf = 0
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / (POSTER_SECONDS * 1000))
      setProgress(p)
      if (p >= 1) go(1)
      else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index])

  useEffect(() => {
    if (video.current) video.current.muted = muted
  }, [muted])

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault()
      go(1)
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault()
      go(-1)
    } else if (e.key.toLowerCase() === 'm') setMuted((m) => !m)
  }

  const side = 'hidden size-12 shrink-0 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/30 disabled:opacity-30 md:grid'

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div className="flex h-full items-center justify-center gap-6 md:p-6" onKeyDown={onKey}>
      <button aria-label="Попереднє відео" className={side} disabled={index === 0} onClick={() => go(-1)} type="button">
        <ChevronLeft className="size-6" />
      </button>

      <div
        className="relative h-full w-full overflow-hidden bg-black md:aspect-[9/16] md:h-[min(100%,860px)] md:w-auto md:rounded-[calc(var(--radius)*1.6)]"
        onTouchEnd={(e) => {
          const s = touch.current
          touch.current = null
          if (!s) return
          const dx = e.changedTouches[0].clientX - s.x
          const dy = e.changedTouches[0].clientY - s.y
          if (Math.max(Math.abs(dx), Math.abs(dy)) < 50) return
          if (Math.abs(dy) > Math.abs(dx)) {
            if (dy < 0) go(1)
            else if (index === 0) onClose()
            else go(-1)
          } else go(dx < 0 ? 1 : -1)
        }}
        onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
      >
        {v.video ? (
          <video
            className="absolute inset-0 size-full object-cover"
            key={v.id}
            onEnded={() => (index < videos.length - 1 ? go(1) : video.current?.play().catch(() => {}))}
            onLoadedMetadata={(e) => {
              // A WebM recorded in a browser has no duration in its header: seek far once to learn it
              const el = e.currentTarget
              if (Number.isFinite(el.duration)) return
              const back = () => {
                if (!Number.isFinite(el.duration)) return
                el.removeEventListener('durationchange', back)
                el.currentTime = 0
                el.play().catch(() => {})
              }
              el.addEventListener('durationchange', back)
              el.currentTime = 1e7
            }}
            onTimeUpdate={(e) => {
              const el = e.currentTarget
              if (Number.isFinite(el.duration) && el.duration > 0) setProgress(el.currentTime / el.duration)
            }}
            playsInline
            poster={v.poster ?? undefined}
            preload="auto"
            ref={video}
          >
            <source src={v.video.url} type={v.video.type} />
          </video>
        ) : (
          v.poster && (
            // eslint-disable-next-line @next/next/no-img-element
            <img alt="" className="absolute inset-0 size-full object-cover motion-reduce:!animate-none" key={v.id} src={v.poster} style={{ animation: `sv-zoom ${POSTER_SECONDS}s ease-out forwards` }} />
          )
        )}
        <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/75" />

        {/* Top: progress, title, counter, sound, close */}
        <div className="absolute inset-x-3 top-3 grid gap-3 text-white">
          <div aria-hidden className="h-[3px] overflow-hidden rounded-full bg-white/30">
            <span className="block h-full rounded-full bg-white" style={{ width: `${progress * 100}%` }} />
          </div>
          <div className="flex items-center gap-2">
            <p className="min-w-0 flex-1 truncate text-sm font-semibold drop-shadow">{v.title}</p>
            <span className="text-xs text-white/80 tabular-nums">
              {index + 1} / {videos.length}
            </span>
            {v.video && (
              <button aria-label={muted ? 'Увімкнути звук' : 'Вимкнути звук'} className="grid size-9 place-items-center rounded-full bg-black/30 hover:bg-black/55" onClick={() => setMuted((m) => !m)} type="button">
                {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
              </button>
            )}
            <button aria-label="Закрити" autoFocus className="grid size-9 place-items-center rounded-full bg-black/30 hover:bg-black/55" onClick={onClose} type="button">
              <X className="size-5" />
            </button>
          </div>
        </div>

        {/* Bottom: caption and the product */}
        <div className="absolute inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] grid gap-3">
          {v.caption && <p className="text-lg leading-snug font-semibold text-white drop-shadow-md">{v.caption}</p>}
          {v.product && <ViewerProduct onNavigate={onClose} p={v.product} />}
        </div>
        <p aria-live="polite" className="sr-only">
          Відео {index + 1} з {videos.length}: {v.title}. {v.caption}
        </p>
      </div>

      <button aria-label="Наступне відео" className={side} disabled={index === videos.length - 1} onClick={() => go(1)} type="button">
        <ChevronRight className="size-6" />
      </button>
    </div>
  )
}

function ViewerProduct({ p, onNavigate }: { p: ShortVideoProduct; onNavigate: () => void }) {
  const { addItem } = useCart()
  const [state, setState] = useState<'idle' | 'adding' | 'done'>('idle')
  useEffect(() => setState('idle'), [p.id])
  const add = async () => {
    setState('adding')
    try {
      await addItem({ product: p.id })
      // No «Додано до кошика» window over the video: the button says it
      track('cart', p.id)
      setState('done')
    } catch {
      setState('idle')
    }
  }
  const sale = !!p.old && p.old > p.price
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-white/95 p-2 text-heading shadow-lg backdrop-blur">
      {p.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img alt="" className="size-12 shrink-0 rounded-xl object-cover" src={p.image} />
      )}
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm leading-snug font-semibold">{p.title}</p>
        <p className="flex items-baseline gap-2 text-sm tabular-nums">
          <b className={sale ? 'text-sale' : ''}>{formatUAH(p.price)}</b>
          {sale && <s className="text-xs text-muted-foreground">{formatUAH(p.old!)}</s>}
        </p>
      </div>
      <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
        {p.variants ? (
          <Link className="inline-flex h-9 w-[104px] items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary-hover" href={`/products/${p.slug}`} onClick={onNavigate}>
            Обрати
          </Link>
        ) : (
          <button
            className="inline-flex h-9 w-[104px] items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-70"
            disabled={state !== 'idle'}
            onClick={add}
            type="button"
          >
            {state === 'done' ? 'Додано ✓' : state === 'adding' ? '…' : 'У кошик'}
          </button>
        )}
        <Link className="inline-flex h-9 w-[104px] items-center justify-center rounded-xl border border-border text-sm font-medium hover:border-primary hover:text-primary" href={`/products/${p.slug}`} onClick={onNavigate}>
          Детальніше
        </Link>
      </div>
    </div>
  )
}
