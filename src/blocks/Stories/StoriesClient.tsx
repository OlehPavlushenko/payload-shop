// Shoppable stories (client): a row of circles, Instagram-like — a green→amber gradient ring with a white gap for
// new ones, a thin grey ring once seen (remembered in localStorage), the cover filling the circle, the label in up
// to two lines, a slowly turning ring on new ones and a caption «Історії — натисніть кружечок…» under the row; on
// desktop the row rides on the hero's bottom edge; centred when it fits, scrolls with snap on phones. On a tap a full-screen viewer in a native <dialog> (focus stays inside, Esc closes): progress bars across the top,
// the photo with a slow zoom (a square / wide photo is shown whole over its blurred copy, not cropped) or the video (muted autoplay, a sound button), the caption, and a product chip with
// the price and «У кошик» (the ecommerce plugin's cart; products with variants open their page instead).
// Tap the left / right third to go back / forward, hold to pause, swipe down to close; arrows, space and Esc
// on the keyboard. No layout jumps: the circles row has a fixed height. Uses next/link, formatUAH, lib/analytics,
// utilities/useBrowser (the seen list), utilities/sizedImage (circle covers at 256 px through Next's optimizer, not the original).
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Pause, Play, Volume2, VolumeX, X } from 'lucide-react'
import Link from 'next/link'
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { track } from '@/lib/analytics'
import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'
import { sizedImage, sizedSrcSet } from '@/utilities/sizedImage'
import { readStored, useStored, writeStored } from '@/utilities/useBrowser'

export type StoryProduct = {
  id: number
  title: string
  slug: string
  price: number
  old: number | null
  image: string | null
  variants: boolean
}
export type Story = {
  id: string
  title: string
  media: string
  video: boolean
  tall: boolean
  cover: string | null
  caption: string
  seconds: number
  products: StoryProduct[]
}

const SEEN_KEY = 'bh-stories-seen'
const parseSeen = (raw: string | null): string[] => {
  try {
    const list: unknown = JSON.parse(raw || '[]')
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}

export function StoriesClient({ stories }: { stories: Story[] }) {
  // The seen stories of this browser (none on the server: every ring starts "new", then the browser's list)
  const seenRaw = useStored(SEEN_KEY)
  const seen = useMemo(() => parseSeen(seenRaw), [seenRaw])
  const [open, setOpen] = useState<number | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)

  const markSeen = useCallback((id: string) => {
    const now = parseSeen(readStored(SEEN_KEY))
    if (now.includes(id)) return
    writeStored(SEEN_KEY, JSON.stringify([...now, id].slice(-100)))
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
      {/* On desktop the row rides on the hero's bottom edge (pulled up over the photo; z-20: above the hero, under the sticky header's z-30). The scroller has room above
          and below, so the rings' halo and shadow are not clipped; centred when it fits, scrolls with snap when not. On desktop
          it keeps clear of the hero's corners, where the slider's dots (left) and arrows (right) sit. Its full-width box
          still lies over them, so on desktop the box lets clicks through and only the circles take them. */}
      <div className="relative z-20 lg:pointer-events-none lg:-mt-22">
        <div className="-mx-4 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0 lg:mx-auto lg:max-w-[calc(100%-19rem)] [&::-webkit-scrollbar]:hidden">
          <ul
            aria-label="Сторіс"
            data-floating-avoid=""
            className="mx-auto flex w-max snap-x snap-mandatory gap-3 px-1 pt-2 pb-1 sm:gap-6 lg:gap-3 lg:pt-3 xl:gap-6"
          >
            {stories.map((s, i) => {
              const done = seen.includes(s.id)
              return (
                <li className="shrink-0 snap-start scroll-ml-4 lg:pointer-events-auto" key={s.id}>
                  <button
                    aria-label={`Історія: ${s.title}${done ? ' (переглянуто)' : ''}`}
                    className="group flex w-20 flex-col items-center gap-2 rounded-2xl outline-none focus-visible:ring-0! focus-visible:ring-offset-0! sm:w-24 lg:w-29"
                    onClick={() => show(i)}
                    type="button"
                  >
                    <span
                      className={cn(
                        'relative grid size-19 place-items-center rounded-full transition-[transform,box-shadow] duration-300 ease-out group-hover:-translate-y-0.5 group-focus-visible:ring-[3px] group-focus-visible:ring-ring/50 group-active:scale-95 sm:size-22 lg:size-28 lg:shadow-[0_0_0_6px_var(--background),0_14px_30px_-12px_rgb(31_51_32/0.5)]',
                        done ? 'bg-border p-px' : 'p-0.75',
                      )}
                    >
                      {/* A new story: the gradient ring slowly turns (as in Instagram), so it reads as «stories», not as slider dots */}
                      {!done && (
                        <span
                          aria-hidden
                          className="absolute inset-0 animate-spin rounded-full bg-[conic-gradient(from_210deg,var(--brand-ink),var(--brand),color-mix(in_oklab,var(--brand)_50%,white),#e2b33d,#e07a3a,var(--brand),var(--brand-ink))] animation-duration-[7s] motion-reduce:animate-none"
                        />
                      )}
                      <span className="relative block size-full overflow-hidden rounded-full border-[3px] border-background bg-muted">
                        {s.cover && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            alt=""
                            className="size-full scale-[1.18] object-cover transition-transform duration-500 ease-out group-hover:scale-[1.26]"
                            decoding="async"
                            loading="lazy"
                            sizes="(min-width: 768px) 118px, 76px"
                            src={sizedImage(s.cover, 256)}
                            srcSet={sizedSrcSet(s.cover, [128, 256])}
                          />
                        )}
                      </span>
                      {s.video && (
                        <span
                          aria-hidden
                          className="absolute right-0.5 bottom-0.5 grid size-6 place-items-center rounded-full border-2 border-background bg-heading text-white sm:right-1 sm:bottom-1 lg:size-7"
                        >
                          <Play className="size-2.5 fill-current lg:size-3" />
                        </span>
                      )}
                    </span>
                    <span
                      className={cn(
                        'line-clamp-2 w-full text-center text-xs leading-tight sm:text-[13px]',
                        done ? 'text-muted-foreground' : 'font-semibold text-heading',
                      )}
                    >
                      {s.title}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        </div>
        {/* Says what the circles are */}
        <p className="mt-2 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <Play aria-hidden className="size-3 fill-current" />
          Історії — натисніть кружечок, щоб подивитися
        </p>
      </div>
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

function Viewer({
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
