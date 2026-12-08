// Product photo gallery. Desktop: a column of thumbnails left of a large rounded square photo — never taller than
// the photo: with many photos it scrolls on its own (the chosen one kept in view, soft fades at the ends); phone: an
// edge-to-edge swipeable slider with a «1 / 3» counter. The chosen variant (from the URL, or the default one —
// useProductSelection) whose option has its own photo scrolls to it, so the photo matches «Колір: …». Square boxes, so nothing jumps while photos load. A click (or Enter) on the photo opens
// the full-screen GalleryLightbox; `badge` (e.g. the sale «−N%») sits over the photo's top-left corner.
// A row with a video (gallery[].video; its image is the cover) plays in the main frame muted, looped, inline, only
// while it is the shown slide, with a sound button; its thumbnail has a ▶; the lightbox pages through photos only.
// The main frame is the end of the product card's photo morph (lib/viewTransition, React <ViewTransition>).
// Uses the embla carousel (ui/carousel), GalleryLightbox, next/image and next/navigation search params.
'use client'

import type { Media, Product } from '@/payload-types'

import { Carousel, type CarouselApi, CarouselContent, CarouselItem } from '@/components/ui/carousel'
import { cn } from '@/utilities/cn'
import { Play, Volume2, VolumeX } from 'lucide-react'
import Image from 'next/image'
import { useSearchParams } from 'next/navigation'
import React, { useEffect, useMemo, useRef, useState, ViewTransition } from 'react'

import { productPhotoTransition } from '@/lib/viewTransition'

import { GalleryLightbox } from './GalleryLightbox'
import { useProductSelection } from './useProductSelection'

type Props = {
  /** For the chosen variant when the URL has none (the default one). */
  product: Product
  gallery: NonNullable<Product['gallery']>
  title: string
  /** Shown over the main photo's top-left corner. */
  badge?: React.ReactNode
}

/** The row's video when it has one (populated, with a URL). */
const videoOf = (item: { video?: unknown }) =>
  typeof item.video === 'object' && item.video && (item.video as Media).url ? (item.video as Media) : null

export const Gallery: React.FC<Props> = ({ product, gallery, title, badge }) => {
  const searchParams = useSearchParams()
  const { groups } = useProductSelection(product)
  const chosenKey = groups.map((g) => g.chosen?.id ?? '').join(',')
  const [api, setApi] = useState<CarouselApi>()
  const [current, setCurrent] = useState(0)
  const [zoomed, setZoomed] = useState<number | null>(null)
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
  useEffect(() => {
    if (!api) return
    const values = [...Array.from(searchParams.values()), ...chosenKey.split(',').filter(Boolean).map(String)]
    const index = items.findIndex((item) => {
      if (!item.variantOption) return false
      const id = typeof item.variantOption === 'object' ? item.variantOption.id : item.variantOption
      return values.includes(String(id))
    })
    if (index !== -1) api.scrollTo(index)
  }, [searchParams, api, items, chosenKey])

  if (!items.length) {
    return <div className="-mx-4 aspect-square bg-secondary md:mx-0 md:rounded-[var(--radius)]" />
  }

  return (
    <div className="gallery-row flex gap-4">
      {items.length > 1 && (
        <div className="gallery-thumbs relative hidden w-20 shrink-0 lg:block">
        <ul
          aria-label="Фото товару"
          className="absolute inset-0 flex flex-col gap-3 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          onScroll={measure}
          ref={thumbs}
        >
          {items.map((item, i) => (
            <li className="shrink-0" key={`${item.image.id}-${i}`}>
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
                  sizes="80px"
                  src={item.image.url!}
                />
                {videoOf(item) && (
                  <span aria-hidden className="absolute inset-0 grid place-items-center bg-black/25 text-white">
                    <Play className="size-5 fill-current" />
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
        <span aria-hidden className={cn('pointer-events-none absolute inset-x-0 top-0 h-10 bg-gradient-to-b from-background to-transparent transition-opacity', more.up ? 'opacity-100' : 'opacity-0')} />
        <span aria-hidden className={cn('pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-background to-transparent transition-opacity', more.down ? 'opacity-100' : 'opacity-0')} />
        </div>
      )}

      <div className="relative -mx-4 min-w-0 flex-1 md:mx-0">
        <ViewTransition default="none" name={productPhotoTransition(product.id)} share="morph">
        <Carousel
          aria-label={`Фото: ${title}`}
          className="overflow-hidden bg-secondary md:rounded-[var(--radius)]"
          opts={{ loop: false }}
          setApi={setApi}
        >
          <CarouselContent className="ml-0">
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
                      preload={i === 0 ? 'auto' : 'metadata'}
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
                  onClick={() => setZoomed(photos.indexOf(i))}
                  type="button"
                >
                  <Image
                    alt={item.image.alt || (i === 0 ? title : '')}
                    className="object-cover"
                    fill
                    fetchPriority={i === 0 ? 'high' : undefined}
                    loading={i === 0 ? 'eager' : undefined}
                    sizes="(min-width: 1024px) 55vw, 100vw"
                    src={item.image.url!}
                  />
                </button>
                )}
              </CarouselItem>
              )
            })}
          </CarouselContent>
        </Carousel>
        </ViewTransition>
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

      <GalleryLightbox
        images={photos.map((i) => items[i].image)}
        index={zoomed}
        onClose={(last) => {
          setZoomed(null)
          api?.scrollTo(photos[last] ?? 0, true)
        }}
        title={title}
      />
    </div>
  )
}
