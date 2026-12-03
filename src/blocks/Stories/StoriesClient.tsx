// Shoppable stories (client): a row of circles (seen ones get a grey ring, remembered in localStorage), and on a
// tap a full-screen viewer in a native <dialog> (focus stays inside, Esc closes): progress bars across the top,
// the photo with a slow zoom or the video (muted autoplay, a sound button), the caption, and a product chip with
// the price and «У кошик» (the ecommerce plugin's cart; products with variants open their page instead).
// Tap the left / right third to go back / forward, hold to pause, swipe down to close; arrows, space and Esc
// on the keyboard. No layout jumps: the circles row has a fixed height. Uses next/link, formatUAH, lib/analytics.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Pause, Play, Volume2, VolumeX, X } from 'lucide-react'
import Link from 'next/link'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import { track } from '@/lib/analytics'
import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'

export type StoryProduct = { id: number; title: string; slug: string; price: number; old: number | null; image: string | null; variants: boolean }
export type Story = { id: string; title: string; media: string; video: boolean; cover: string | null; caption: string; seconds: number; products: StoryProduct[] }

const SEEN_KEY = 'bh-stories-seen'
const readSeen = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')
  } catch {
    return []
  }
}

export function StoriesClient({ stories }: { stories: Story[] }) {
  const [seen, setSeen] = useState<string[]>([])
  const [open, setOpen] = useState<number | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => setSeen(readSeen()), [])
  const markSeen = useCallback((id: string) => {
    setSeen((s) => {
      if (s.includes(id)) return s
      const next = [...s, id].slice(-100)
      try {
        localStorage.setItem(SEEN_KEY, JSON.stringify(next))
      } catch {}
      return next
    })
  }, [])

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
      <ul aria-label="Сторіс" className="-mx-1 flex h-[112px] gap-4 overflow-x-auto px-1 pt-1 [scrollbar-width:none] sm:gap-6">
        {stories.map((s, i) => {
          const done = seen.includes(s.id)
          return (
            <li className="shrink-0" key={s.id}>
              <button aria-label={`Історія: ${s.title}`} className="group flex w-[76px] flex-col items-center gap-1.5 rounded-xl sm:w-[84px]" onClick={() => show(i)} type="button">
                <span
                  className={cn(
                    'grid size-[72px] place-items-center rounded-full p-[3px] transition-transform group-hover:scale-105 sm:size-[80px]',
                    done ? 'bg-border' : 'bg-[conic-gradient(from_200deg,var(--color-primary),#f1c232,#e0703a,var(--color-primary))]',
                  )}
                >
                  <span className="block size-full overflow-hidden rounded-full border-[3px] border-background bg-muted">
                    {s.cover && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img alt="" className="size-full object-cover" loading="lazy" src={s.cover} />
                    )}
                  </span>
                </span>
                <span className={cn('w-full truncate text-center text-xs', done ? 'text-muted-foreground' : 'font-medium text-heading')}>{s.title}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <dialog
        aria-label="Сторіс"
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-transparent p-0 backdrop:bg-black/85"
        onCancel={(e) => {
          e.preventDefault()
          close()
        }}
        ref={dialog}
      >
        {open !== null && (
          <Viewer
            index={open}
            onClose={close}
            onIndex={(i) => (i < 0 || i >= stories.length ? close() : setOpen(i))}
            onSeen={markSeen}
            stories={stories}
          />
        )}
      </dialog>
    </>
  )
}

function Viewer({ stories, index, onIndex, onClose, onSeen }: { stories: Story[]; index: number; onIndex: (i: number) => void; onClose: () => void; onSeen: (id: string) => void }) {
  const s = stories[index]
  const [progress, setProgress] = useState(0)
  const [paused, setPaused] = useState(false)
  const [muted, setMuted] = useState(true)
  const video = useRef<HTMLVideoElement>(null)
  const elapsed = useRef(0)
  const touch = useRef<{ x: number; y: number; t: number } | null>(null)
  const holdTimer = useRef<number | null>(null)
  const held = useRef(false)

  // A new story: from the start, counted as seen
  useEffect(() => {
    elapsed.current = 0
    setProgress(0)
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
      <div className="relative h-full w-full overflow-hidden bg-black sm:h-[min(92dvh,820px)] sm:w-auto sm:aspect-[9/16] sm:rounded-2xl">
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
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            alt=""
            className="story-kenburns absolute inset-0 size-full object-cover"
            key={s.media}
            src={s.media}
            style={{ animationDuration: `${Math.max(3, s.seconds)}s`, animationPlayState: paused ? 'paused' : 'running' }}
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/60" />

        {/* Tap zones (left third back, the rest forward), hold to pause, swipe down to close */}
        <div className="absolute inset-0 touch-none" onPointerCancel={() => setPaused(false)} onPointerDown={onDown} onPointerUp={onUp} />

        {/* Progress bars */}
        <div aria-hidden className="absolute inset-x-3 top-3 flex gap-1">
          {stories.map((x, i) => (
            <span className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35" key={x.id}>
              <span className="block h-full origin-left bg-white" style={{ transform: `scaleX(${i < index ? 1 : i > index ? 0 : progress})` }} />
            </span>
          ))}
        </div>

        {/* Title and controls */}
        <div className="absolute inset-x-3 top-6 flex items-center gap-2 text-white">
          <span className="flex-1 truncate text-sm font-semibold drop-shadow">{s.title}</span>
          <button aria-label={paused ? 'Продовжити' : 'Пауза'} className="grid size-9 place-items-center rounded-full bg-black/30 hover:bg-black/55" onClick={() => setPaused((p) => !p)} type="button">
            {paused ? <Play className="size-4" /> : <Pause className="size-4" />}
          </button>
          {s.video && (
            <button aria-label={muted ? 'Увімкнути звук' : 'Вимкнути звук'} className="grid size-9 place-items-center rounded-full bg-black/30 hover:bg-black/55" onClick={() => setMuted((m) => !m)} type="button">
              {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
            </button>
          )}
          <button aria-label="Закрити" className="grid size-9 place-items-center rounded-full bg-black/30 hover:bg-black/55" onClick={onClose} type="button">
            <X className="size-5" />
          </button>
        </div>

        {/* Caption and products */}
        <div className="absolute inset-x-3 bottom-4 grid gap-2.5">
          {s.caption && <p className="text-lg leading-snug font-semibold text-white drop-shadow-md">{s.caption}</p>}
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
        <img alt="" className="size-12 shrink-0 rounded-xl object-cover" src={p.image} />
      )}
      <Link className="min-w-0 flex-1" href={`/products/${p.slug}`} onClick={onNavigate}>
        <span className="line-clamp-1 text-sm font-semibold">{p.title}</span>
        <span className="flex items-baseline gap-2 text-sm tabular-nums">
          <b className={p.old && p.old > p.price ? 'text-sale' : ''}>{formatUAH(p.price)}</b>
          {p.old && p.old > p.price && <s className="text-xs text-muted-foreground">{formatUAH(p.old)}</s>}
        </span>
      </Link>
      {p.variants ? (
        <Link className="inline-flex h-10 w-[104px] shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary-hover" href={`/products/${p.slug}`} onClick={onNavigate}>
          Обрати
        </Link>
      ) : (
        <button
          className="inline-flex h-10 w-[104px] shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary-hover disabled:opacity-70"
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
