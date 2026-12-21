// Stories viewer (client): the full-screen story inside the row's native <dialog> — progress bars, the photo with a slow
// zoom (whole over its blurred copy when square / wide) or the muted video with a sound button, the caption and the product
// chips with the price and «У кошик» (products with variants open their page). Tap left / right third, hold to pause,
// swipe down to close, arrows / space / Esc. Uses the ecommerce plugin's cart, formatUAH, lib/analytics, utilities/sizedImage.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Pause, Play, Volume2, VolumeX, X } from 'lucide-react'
import Link from 'next/link'
import React, { useEffect, useRef, useState } from 'react'
import { track } from '@/lib/analytics'
import { formatUAH } from '@/lib/currency'
import { sizedImage } from '@/utilities/sizedImage'

import type { Story, StoryProduct } from './StoriesClient'

export function Viewer({
  stories,
  index,
  onIndex,
  onClose,
  onSeen,
}: {
  stories: Story[]
  index: number
  onIndex: (i: number) => void
  onClose: () => void
  onSeen: (id: string) => void
}) {
  const s = stories[index]
  const [progress, setProgress] = useState(0)
  const [paused, setPaused] = useState(false)
  const [muted, setMuted] = useState(true)
  const video = useRef<HTMLVideoElement>(null)
  const elapsed = useRef(0)
  const touch = useRef<{ x: number; y: number; t: number } | null>(null)
  const holdTimer = useRef<number | null>(null)
  const held = useRef(false)

  // A new story: from the start (the bar reset while rendering), counted as seen
  const [shownId, setShownId] = useState(s.id)
  if (shownId !== s.id) {
    setShownId(s.id)
    setProgress(0)
  }
  useEffect(() => {
    elapsed.current = 0
    onSeen(s.id)
  }, [s.id, onSeen])

  // The clock: the video's own time, or the photo's seconds
  useEffect(() => {
    if (paused) {
      video.current?.pause()
      return
    }
    if (s.video) {
      const v = video.current
      v?.play().catch(() => {})
      let raf = 0
      const tick = () => {
        if (v && v.duration) setProgress(v.currentTime / v.duration)
        raf = requestAnimationFrame(tick)
      }
      raf = requestAnimationFrame(tick)
      return () => cancelAnimationFrame(raf)
    }
    let last = performance.now()
    let raf = 0
    const total = Math.max(3, s.seconds) * 1000
    const tick = (now: number) => {
      elapsed.current += now - last
      last = now
      const p = elapsed.current / total
      setProgress(Math.min(1, p))
      if (p >= 1) onIndex(index + 1)
      else raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [paused, s, index, onIndex])

  // Keyboard: arrows, space, Esc (the dialog's own cancel)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') onIndex(index + 1)
      else if (e.key === 'ArrowLeft') onIndex(Math.max(0, index - 1))
      else if (e.key === ' ' && (e.target as HTMLElement)?.tagName !== 'BUTTON') {
        e.preventDefault()
        setPaused((p) => !p)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [index, onIndex])

  const onDown = (e: React.PointerEvent) => {
    touch.current = { x: e.clientX, y: e.clientY, t: Date.now() }
    held.current = false
    holdTimer.current = window.setTimeout(() => {
      held.current = true
      setPaused(true)
    }, 220)
  }
  const onUp = (e: React.PointerEvent) => {
    if (holdTimer.current) window.clearTimeout(holdTimer.current)
    const t = touch.current
    touch.current = null
    if (held.current) {
      held.current = false
      setPaused(false)
      return
    }
    if (!t) return
    const dy = e.clientY - t.y
    if (dy > 80) return onClose() // swipe down
    const box = (e.currentTarget as HTMLElement).getBoundingClientRect()
    if (e.clientX - box.left < box.width / 3) onIndex(Math.max(0, index - 1))
    else onIndex(index + 1)
  }

  return (
    <div className="grid h-full place-items-center">
      <div className="relative h-full w-full overflow-hidden bg-black sm:h-[min(92dvh,820px)] sm:w-auto sm:aspect-9/16 sm:rounded-2xl">
        {/* The media */}
        {s.video ? (
          <video
            className="absolute inset-0 size-full object-cover"
            key={s.media}
            muted={muted}
            onEnded={() => onIndex(index + 1)}
            playsInline
            ref={video}
            src={s.media}
          />
        ) : s.tall ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt=""
            className="story-kenburns absolute inset-0 size-full object-cover"
            key={s.media}
            src={sizedImage(s.media, 828)}
            style={{
              animationDuration: `${Math.max(3, s.seconds)}s`,
              animationPlayState: paused ? 'paused' : 'running',
            }}
          />
        ) : (
          // A square / wide photo: whole, over its own blurred, darkened copy (no cut-off product)
          <React.Fragment key={s.media}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt=""
              aria-hidden
              className="absolute inset-0 size-full scale-125 object-cover opacity-80 blur-2xl"
              src={sizedImage(s.media, 256)}
            />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt=""
              className="story-kenburns absolute inset-x-0 top-1/2 aspect-square w-full translate-y-[-58%] object-cover shadow-[0_20px_60px_-20px_rgb(0_0_0/0.6)]"
              src={sizedImage(s.media, 828)}
              style={{
                animationDuration: `${Math.max(3, s.seconds)}s`,
                animationPlayState: paused ? 'paused' : 'running',
              }}
            />
          </React.Fragment>
        )}
        <div className="pointer-events-none absolute inset-0 bg-linear-to-b from-black/45 via-transparent to-black/60" />

        {/* Tap zones (left third back, the rest forward), hold to pause, swipe down to close */}
        <div
          className="absolute inset-0 touch-none"
          onPointerCancel={() => setPaused(false)}
          onPointerDown={onDown}
          onPointerUp={onUp}
        />

        {/* Progress bars */}
        <div aria-hidden className="absolute inset-x-3 top-3 flex gap-1">
          {stories.map((x, i) => (
            <span className="h-0.75 flex-1 overflow-hidden rounded-full bg-white/35" key={x.id}>
              <span
                className="block h-full origin-left bg-white"
                style={{ transform: `scaleX(${i < index ? 1 : i > index ? 0 : progress})` }}
              />
            </span>
          ))}
        </div>

        {/* Title and controls */}
        <div className="absolute inset-x-3 top-6 flex items-center gap-2 text-white">
          <span className="flex min-w-0 flex-1 items-center gap-2">
            {s.cover && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                alt=""
                className="size-8 shrink-0 rounded-full border-2 border-white/80 object-cover"
                src={sizedImage(s.cover, 64)}
              />
            )}
            <span className="truncate text-sm font-semibold drop-shadow">{s.title}</span>
            <span className="shrink-0 text-xs text-white/70 tabular-nums">
              {index + 1}/{stories.length}
            </span>
          </span>
          <button
            aria-label={paused ? 'Продовжити' : 'Пауза'}
            className="grid size-9 place-items-center rounded-full bg-black/30 hover:bg-black/55"
            onClick={() => setPaused((p) => !p)}
            type="button"
          >
            {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
          </button>
          {s.video && (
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
            className="grid size-9 place-items-center rounded-full bg-black/30 hover:bg-black/55"
            onClick={onClose}
            type="button"
          >
            <X className="size-5" />
          </button>
        </div>

        {/* Caption and products */}
        <div className="absolute inset-x-3 bottom-4 grid gap-2.5">
          {s.caption && (
            <p className="text-lg leading-snug font-semibold text-white drop-shadow-md">
              {s.caption}
            </p>
          )}
          {s.products.map((p) => (
            <ProductChip key={p.id} onNavigate={onClose} p={p} />
          ))}
        </div>
        <p aria-live="polite" className="sr-only">
          Історія {index + 1} з {stories.length}: {s.title}. {s.caption}
        </p>
      </div>
    </div>
  )
}

function ProductChip({ p, onNavigate }: { p: StoryProduct; onNavigate: () => void }) {
  const { addItem } = useCart()
  const [state, setState] = useState<'idle' | 'adding' | 'done'>('idle')
  const add = async () => {
    setState('adding')
    try {
      await addItem({ product: p.id })
      // Counted for analytics; no «Додано до кошика» window over the story — the chip says «Додано ✓»
      track('cart', p.id)
      setState('done')
    } catch {
      setState('idle')
    }
  }
  return (
    <div className="relative z-10 flex items-center gap-3 rounded-2xl bg-white/95 p-2 pr-2.5 text-heading shadow-lg backdrop-blur">
      {p.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          className="size-12 shrink-0 rounded-xl object-cover"
          src={sizedImage(p.image, 128)}
        />
      )}
      <Link className="min-w-0 flex-1" href={`/products/${p.slug}`} onClick={onNavigate}>
        <span className="line-clamp-1 text-sm font-semibold">{p.title}</span>
        <span className="flex items-baseline gap-2 text-sm tabular-nums">
          <b className={p.old && p.old > p.price ? 'text-sale' : ''}>{formatUAH(p.price)}</b>
          {p.old && p.old > p.price && (
            <s className="text-xs text-muted-foreground">{formatUAH(p.old)}</s>
          )}
        </span>
      </Link>
      {p.variants ? (
        <Link
          className="inline-flex h-10 w-26 shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary-hover"
          href={`/products/${p.slug}`}
          onClick={onNavigate}
        >
          Обрати
        </Link>
      ) : (
        <button
          className="inline-flex h-10 w-26 shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-70"
          disabled={state !== 'idle'}
          onClick={add}
          type="button"
        >
          {state === 'done' ? 'Додано ✓' : state === 'adding' ? '…' : 'У кошик'}
        </button>
      )}
    </div>
  )
}
