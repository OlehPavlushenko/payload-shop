// Product photo gallery. Desktop: a column of thumbnails left of a large rounded square photo — never taller than
// the photo: with many photos it scrolls on its own (the chosen one kept in view, the photos fading out and round ↑ / ↓
// buttons at the ends that have more, a click moves whole thumbnails); phone: an
// edge-to-edge swipeable slider with a «1 / 3» counter. The chosen variant (from the URL, or the default one —
// useProductSelection) whose option has its own photo scrolls to it, so the photo matches «Колір: …» — from the
// server HTML on (the carousel starts on that slide). Square boxes, so nothing jumps while photos load. A click (or Enter) on the photo opens
// the full-screen GalleryLightbox; `badge` (e.g. the sale «−N%») sits over the photo's top-left corner.
// A row with a video (gallery[].video; its image is the cover) plays in the main frame muted, looped, inline, only
// while it is the shown slide, with a sound button; its thumbnail has a ▶; the lightbox pages through photos only.
// Uses the embla carousel (ui/carousel), GalleryLightbox (own chunk, on demand), next/image and the page address parameters (./ProductParams).
'use client'

import type { Media, Product } from '@/payload-types'

import { Carousel, type CarouselApi, CarouselContent, CarouselItem } from '@/components/ui/carousel'
import { cn } from '@/utilities/cn'
import { ChevronDown, ChevronUp, Play, Volume2, VolumeX } from 'lucide-react'
import dynamic from 'next/dynamic'
import Image from 'next/image'
import { holdProductReveal, paramsMatchAddress, useProductParams } from './ProductParams'
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { useProductSelection } from './useProductSelection'

// The full-screen viewer is its own chunk: fetched when the pointer comes onto a photo, mounted from the first zoom on
const loadLightbox = () => import('./GalleryLightbox').then((m) => m.GalleryLightbox)
const GalleryLightbox = dynamic(loadLightbox, { ssr: false })

type Props = {
  /** For the chosen variant when the URL has none (the default one). */
  product: Product
  gallery: NonNullable<Product['gallery']>
  title: string
  /** Shown over the main photo's top-left corner. */
  badge?: React.ReactNode
}

/** How many times wider than the square box a photo has to be to fill it (object-cover): a 3:2 photo needs 1.5×
 * the box's width, or the browser picks a file too short for the box and stretches it (blurry thumbnails). */
const coverRatio = (m: Media) =>
  m.width && m.height && m.width > m.height ? m.width / m.height : 1

/** The row's video when it has one (populated, with a URL). */
const videoOf = (item: { video?: unknown }) =>
  typeof item.video === 'object' && item.video && (item.video as Media).url
    ? (item.video as Media)
    : null

/** A thumbnail and its gap (w-20 + gap-3): the column moves by whole thumbnails, one less than fits. */
const THUMB_STEP = 92
const pageOf = (height: number) => Math.max(1, Math.floor(height / THUMB_STEP) - 1) * THUMB_STEP
/** The thumbnail column's edge fades: 48 px at an end with more photos, none at a reached end. */
const fadeMask = (more: { up: boolean; down: boolean }) =>
  `linear-gradient(to bottom, ${more.up ? 'transparent, #000 48px' : '#000, #000'}, ${more.down ? '#000 calc(100% - 48px), transparent' : '#000'})`

export const Gallery: React.FC<Props> = ({ product, gallery, title, badge }) => {
  const searchParams = useProductParams()
  const { groups } = useProductSelection(product)
  const chosenKey = groups.map((g) => g.chosen?.id ?? '').join(',')
  const [api, setApi] = useState<CarouselApi>()
  const [zoomed, setZoomed] = useState<number | null>(null)
  const [zoomUsed, setZoomUsed] = useState(false)
  const thumbs = useRef<HTMLUListElement>(null)
  // Which ends of the thumbnail column have more photos (the fades)
  const [more, setMore] = useState({ up: false, down: false })
  const measure = () => {
    const el = thumbs.current
    if (!el) return
    setMore({ up: el.scrollTop > 4, down: el.scrollTop + el.clientHeight < el.scrollHeight - 4 })
  }

  const [sound, setSound] = useState(false)
  const videos = useRef<(HTMLVideoElement | null)[]>([])
  const items = useMemo(
    () =>
      gallery.filter(
        (item): item is typeof item & { image: Media } =>
          typeof item.image === 'object' && !!item.image?.url,
      ),
    [gallery],
  )

  // The slide of the chosen option's own photo (-1: none)
  const chosenIndex = useMemo(() => {
    const values = [...Array.from(searchParams.values()), ...chosenKey.split(',').filter(Boolean)]
    return items.findIndex((item) => {
      if (!item.variantOption) return false
      const id = typeof item.variantOption === 'object' ? item.variantOption.id : item.variantOption
      return values.includes(String(id))
    })
  }, [searchParams, chosenKey, items])
  // The first slide, fixed at mount: the server HTML already shows the chosen variant's photo (no flip on load)
  const [start] = useState(() => Math.max(chosenIndex, 0))
  const [current, setCurrent] = useState(start)

  // Indexes of the photo slides (the lightbox shows photos only)
  const photos = useMemo(() => items.flatMap((item, i) => (videoOf(item) ? [] : [i])), [items])

  useEffect(() => {
    if (!api) return
    const onSelect = () => setCurrent(api.selectedScrollSnap())
    onSelect()
    api.on('select', onSelect)
    return () => {
      api.off('select', onSelect)
    }
  }, [api])

  // Only the shown video plays (from the start when it comes back)
  useEffect(() => {
    videos.current.forEach((v, i) => {
      if (!v) return
      if (i === current) void v.play().catch(() => {})
      else {
        v.pause()
        v.currentTime = 0
      }
    })
  }, [current, items.length])

  // Keep the current thumbnail in view inside the column (without moving the page)
  useEffect(() => {
    const el = thumbs.current
    const item = el?.children[current] as HTMLElement | undefined
    if (!el || !item) return
    const top = item.offsetTop - el.offsetTop
    if (top < el.scrollTop) el.scrollTo({ top: top - 8, behavior: 'smooth' })
    else if (top + item.offsetHeight > el.scrollTop + el.clientHeight)
      el.scrollTo({ top: top + item.offsetHeight - el.clientHeight + 8, behavior: 'smooth' })
  }, [current])
  useEffect(() => {
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [items.length])

  // A chosen variant option with its own photo → show that photo.
  // A page opened with a variant in the address stays hidden until this has jumped (no slide) to its photo.
  const release = useRef<(() => void) | null>(null)
  const positioned = useRef(false)
  useLayoutEffect(() => {
    if (!items.length) return
    const done = holdProductReveal()
    release.current = done
    return done
  }, [items.length])
  useEffect(() => {
    if (!api) return
    if (chosenIndex !== -1) api.scrollTo(chosenIndex, !positioned.current)
    if (paramsMatchAddress(searchParams)) {
      positioned.current = true
      release.current?.()
    }
  }, [api, chosenIndex, searchParams])

  if (!items.length) {
    return <div className="-mx-4 aspect-square bg-secondary md:mx-0 md:rounded-[var(--radius)]" />
  }

  return (
    <div className="gallery-row flex gap-4">
      {items.length > 1 && (
        <div className="gallery-thumbs relative hidden w-20 shrink-0 lg:block">
          <ul
            aria-label="Фото товару"
            className="absolute inset-0 flex snap-y snap-mandatory flex-col gap-3 overflow-y-auto scrollbar-none"
            onScroll={measure}
            ref={thumbs}
            // The photos themselves fade at an end with more (a painted strip showed as a white box on the cream page)
            style={{ maskImage: fadeMask(more), WebkitMaskImage: fadeMask(more) }}
          >
            {items.map((item, i) => (
              <li className="shrink-0 snap-start" key={`${item.image.id}-${i}`}>
                <button
                  aria-current={i === current}
                  aria-label={`Фото ${i + 1} з ${items.length}`}
                  className={cn(
                    'relative block aspect-square w-full overflow-hidden rounded-[10px] border-2 bg-secondary outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50',
                    i === current ? 'border-primary' : 'border-transparent hover:border-border',
                  )}
                  onClick={() => api?.scrollTo(i)}
                  type="button"
                >
                  <Image
                    alt=""
                    className="object-cover"
                    fill
                    sizes={`${Math.ceil(80 * coverRatio(item.image))}px`}
                    src={item.image.url!}
                  />
                  {videoOf(item) && (
                    <span
                      aria-hidden
                      className="absolute inset-0 grid place-items-center bg-black/25 text-white"
                    >
                      <Play className="size-5 fill-current" />
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          {(['up', 'down'] as const).map((end) => {
            const Icon = end === 'up' ? ChevronUp : ChevronDown
            return (
              <div
                className={cn(
                  'pointer-events-none absolute inset-x-0 flex justify-center transition-opacity',
                  end === 'up' ? 'top-0' : 'bottom-0',
                  more[end] ? 'opacity-100' : 'opacity-0',
                )}
                key={end}
              >
                {/* More photos that way: a page of whole thumbnails per click (the fade alone read as the end) */}
                <button
                  aria-label={end === 'up' ? 'Попередні фото' : 'Наступні фото'}
                  className={cn(
                    'grid size-8 place-items-center rounded-full border border-border bg-background text-heading shadow-sm outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50',
                    more[end] ? 'pointer-events-auto' : 'invisible',
                  )}
                  onClick={() => {
                    const el = thumbs.current
                    if (el)
                      el.scrollBy({
                        top: (end === 'up' ? -1 : 1) * pageOf(el.clientHeight),
                        behavior: 'smooth',
                      })
                  }}
                  tabIndex={-1}
                  type="button"
                >
                  <Icon className="size-4" />
                </button>
              </div>
            )
          })}
        </div>
      )}

      <div className="relative -mx-4 min-w-0 flex-1 md:mx-0">
        <Carousel
          aria-label={`Фото: ${title}`}
          className="overflow-hidden bg-secondary md:rounded-[var(--radius)]"
          opts={{ loop: false, startIndex: start }}
          setApi={setApi}
        >
          <CarouselContent
            className="ml-0"
            // Before embla starts, the HTML stands on the start slide (embla then sets the same transform itself)
            style={start ? { transform: `translate3d(-${start * 100}%, 0, 0)` } : undefined}
          >
            {items.map((item, i) => {
              const video = videoOf(item)
              return (
                <CarouselItem className="pl-0" key={`${item.image.id}-${i}`}>
                  {video ? (
                    <div className="relative aspect-square w-full overflow-hidden bg-secondary">
                      {/* A vertical clip in the square frame: its cover, blurred, fills the sides */}
                      <Image
                        alt=""
                        aria-hidden
                        className="scale-110 object-cover opacity-70 blur-2xl"
                        fill
                        sizes="10vw"
                        src={item.image.url!}
                      />
                      <video
                        aria-label={`Відео: ${title}`}
                        className="absolute inset-0 size-full object-contain"
                        loop
                        muted={!sound}
                        playsInline
                        poster={item.image.url!}
                        preload={i === start ? 'auto' : 'metadata'}
                        ref={(el) => {
                          videos.current[i] = el
                        }}
                        src={video.url!}
                      />
                      <button
                        aria-label={sound ? 'Вимкнути звук' : 'Увімкнути звук'}
                        aria-pressed={sound}
                        className="absolute bottom-4 left-4 flex size-10 items-center justify-center rounded-full bg-card/85 text-heading backdrop-blur hover:bg-card"
                        onClick={() => setSound((s) => !s)}
                        type="button"
                      >
                        {sound ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
                      </button>
                    </div>
                  ) : (
                    <button
                      aria-label={`Збільшити фото ${i + 1}`}
                      className="relative block aspect-square w-full cursor-zoom-in outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset"
                      onClick={() => {
                        setZoomUsed(true)
                        setZoomed(photos.indexOf(i))
                      }}
                      onPointerEnter={() => void loadLightbox()}
                      type="button"
                    >
                      <Image
                        alt={item.image.alt || (i === 0 ? title : '')}
                        className="object-cover"
                        fill
                        fetchPriority={i === start ? 'high' : undefined}
                        loading={i === start ? 'eager' : undefined}
                        sizes={`(min-width: 1024px) ${Math.ceil(55 * coverRatio(item.image))}vw, ${Math.ceil(100 * coverRatio(item.image))}vw`}
                        src={item.image.url!}
                      />
                    </button>
                  )}
                </CarouselItem>
              )
            })}
          </CarouselContent>
        </Carousel>
        {badge && <div className="pointer-events-none absolute top-4 left-4">{badge}</div>}
        {items.length > 1 && (
          <span
            aria-hidden
            className="absolute top-4 right-4 rounded-full bg-card/85 px-2.5 py-1 text-xs font-medium text-heading tabular-nums backdrop-blur lg:hidden"
          >
            {current + 1} / {items.length}
          </span>
        )}
      </div>

      {zoomUsed && (
        <GalleryLightbox
          images={photos.map((i) => items[i].image)}
          index={zoomed}
          onClose={(last) => {
            setZoomed(null)
            api?.scrollTo(photos[last] ?? 0, true)
          }}
          title={title}
        />
      )}
    </div>
  )
}
