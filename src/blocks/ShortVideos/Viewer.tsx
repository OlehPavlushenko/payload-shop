// The «Відео» block's viewer (./Component.client): a native <dialog> (Esc closes, focus stays inside) with the video
// and sound (toggle), a progress bar, «2 / 6», the caption and the product card with «У кошик» / «Детальніше»; prev /
// next by the side arrows, ←/→/↑/↓ keys, a swipe in any direction (down on the first… closes), the end of a video
// goes to the next one; a poster-only item stays POSTER_SECONDS with a slow zoom. «wide»: the bar on top, the 16:9
// video, the caption and product under it. Uses the ecommerce plugin's useCart,
// lib/analytics, formatUAH, next/link and lucide icons.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { ChevronLeft, ChevronRight, Volume2, VolumeX, X } from 'lucide-react'
import Link from 'next/link'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import { track } from '@/lib/analytics'
import { formatUAH } from '@/lib/currency'
import { sizedImage } from '@/utilities/sizedImage'

import { POSTER_SECONDS, reducedMotion, type ShortVideo, type ShortVideoProduct } from './kit'

export function Viewer({
  videos,
  index,
  onIndex,
  onClose,
  wide,
}: {
  videos: ShortVideo[]
  index: number
  onIndex: (i: number) => void
  onClose: () => void
  wide: boolean
}) {
  const v = videos[index]
  const video = useRef<HTMLVideoElement>(null)
  const [muted, setMuted] = useState(false)
  // Progress of the item shown now (a new item starts at 0 without resetting state in an effect)
  const [prog, setProg] = useState({ index, value: 0 })
  const progress = prog.index === index ? prog.value : 0
  const setProgress = (value: number) => setProg({ index, value })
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

  const side =
    'hidden size-12 shrink-0 place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/30 disabled:opacity-30 md:grid'

  const swipe = {
    onTouchStart: (e: React.TouchEvent) =>
      (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }),
    onTouchEnd: (e: React.TouchEvent) => {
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
    },
  }

  const media = v.video ? (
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
        if (Number.isFinite(el.duration) && el.duration > 0)
          setProgress(el.currentTime / el.duration)
      }}
      playsInline
      poster={sizedImage(v.poster, 828) ?? undefined}
      preload="auto"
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
        key={v.id}
        src={sizedImage(v.poster, 828)}
        style={{ animation: `sv-zoom ${POSTER_SECONDS}s ease-out forwards` }}
      />
    )
  )

  // Top: progress, title, counter, sound, close (over the video when vertical, above it when wide)
  const top = (
    <div
      className={wide ? 'grid gap-3 text-white' : 'absolute inset-x-3 top-3 grid gap-3 text-white'}
    >
      <div aria-hidden className="h-0.75 overflow-hidden rounded-full bg-white/30">
        <span
          className="block h-full rounded-full bg-white"
          style={{ width: `${progress * 100}%` }}
        />
      </div>
      <div className="flex items-center gap-2">
        <p className="min-w-0 flex-1 truncate text-sm font-semibold drop-shadow">{v.title}</p>
        <span className="text-xs text-white/80 tabular-nums">
          {index + 1} / {videos.length}
        </span>
        {v.video && (
          <button
            aria-label={muted ? 'Увімкнути звук' : 'Вимкнути звук'}
            className="grid size-9 place-items-center rounded-full bg-black/30 hover:bg-black/55"
            onClick={() => setMuted((m) => !m)}
            type="button"
          >
            {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </button>
        )}
        <button
          aria-label="Закрити"
          autoFocus
          className="grid size-9 place-items-center rounded-full bg-black/30 hover:bg-black/55"
          onClick={onClose}
          type="button"
        >
          <X className="size-5" />
        </button>
      </div>
    </div>
  )

  // Bottom: caption and the product
  const bottom = (
    <div
      className={
        wide
          ? 'grid gap-3'
          : 'absolute inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] grid gap-3'
      }
    >
      {v.caption && (
        <p
          className={
            wide
              ? 'text-base leading-snug text-white/85'
              : 'text-lg leading-snug font-semibold text-white drop-shadow-md'
          }
        >
          {v.caption}
        </p>
      )}
      {v.product && <ViewerProduct key={v.product.id} onNavigate={onClose} p={v.product} />}
    </div>
  )

  const live = (
    <p aria-live="polite" className="sr-only">
      Відео {index + 1} з {videos.length}: {v.title}. {v.caption}
    </p>
  )

  return (
    <div className="flex h-full items-center justify-center gap-6 md:p-6" onKeyDown={onKey}>
      <button
        aria-label="Попереднє відео"
        className={side}
        disabled={index === 0}
        onClick={() => go(-1)}
        type="button"
      >
        <ChevronLeft className="size-6" />
      </button>

      {wide ? (
        // The bar, the 16:9 video, caption and product stacked; as wide as the screen height allows
        <div
          className="flex w-full flex-col gap-3 px-3 md:px-0"
          style={{ maxWidth: 'min(1100px, calc((100dvh - 260px) * 16 / 9))' }}
          {...swipe}
        >
          {top}
          <div className="relative aspect-video w-full overflow-hidden rounded-[calc(var(--radius)*1.2)] bg-black">
            {media}
          </div>
          {bottom}
          {live}
        </div>
      ) : (
        <div
          className="relative h-full w-full overflow-hidden bg-black md:aspect-[9/16] md:h-[min(100%,860px)] md:w-auto md:rounded-[calc(var(--radius)*1.6)]"
          {...swipe}
        >
          {media}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/75"
          />
          {top}
          {bottom}
          {live}
        </div>
      )}

      <button
        aria-label="Наступне відео"
        className={side}
        disabled={index === videos.length - 1}
        onClick={() => go(1)}
        type="button"
      >
        <ChevronRight className="size-6" />
      </button>
    </div>
  )
}

function ViewerProduct({ p, onNavigate }: { p: ShortVideoProduct; onNavigate: () => void }) {
  const { addItem } = useCart()
  const [state, setState] = useState<'idle' | 'adding' | 'done'>('idle')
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
        <img
          alt=""
          className="size-12 shrink-0 rounded-xl object-cover"
          src={sizedImage(p.image, 128)}
        />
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
          <Link
            className="inline-flex h-9 w-26 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
            href={`/products/${p.slug}`}
            onClick={onNavigate}
          >
            Обрати
          </Link>
        ) : (
          <button
            className="inline-flex h-9 w-26 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-70"
            disabled={state !== 'idle'}
            onClick={add}
            type="button"
          >
            {state === 'done' ? 'Додано ✓' : state === 'adding' ? '…' : 'У кошик'}
          </button>
        )}
        <Link
          className="inline-flex h-9 w-26 items-center justify-center rounded-xl border border-border text-sm font-medium hover:border-primary hover:text-primary"
          href={`/products/${p.slug}`}
          onClick={onNavigate}
        >
          Детальніше
        </Link>
      </div>
    </div>
  )
}
