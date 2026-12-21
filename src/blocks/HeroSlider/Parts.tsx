// Hero slider parts (client): SlidePicture (the desktop + phone <picture>, the first slide preloads both — the page's LCP),
// SlideTrack (the «slide» effect: the embla carousel, a card over each photo on desktop) and Controls (pause, dots,
// arrows; on phones only the dots show). State lives in ./Component.client. Uses next/image getImageProps, react-dom
// preload, embla's viewport ref, lucide-react, components/Accent and ui/button.
'use client'

import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react'
import { getImageProps } from 'next/image'
import Link from 'next/link'
import React from 'react'
import { preload } from 'react-dom'

import { Accent, plainText } from '@/components/Accent'
import { Button } from '@/components/ui/button'
import { cn } from '@/utilities/cn'

import type { Slide } from './Component.client'

// The desktop picture from 640 px: tablets show the photo full width in a 2:1 box, where the phone picture (often
// ~770 px wide or portrait) was blurry or cropped hard
const WIDE_FROM = 640
const DESKTOP_SIZES = '(min-width: 1376px) 790px, (min-width: 1024px) 58vw, 100vw'

export function SlidePicture({ slide, first }: { slide: Slide; first: boolean }) {
  const common = { alt: slide.image.alt || plainText(slide.heading), fill: true as const }
  const {
    props: { srcSet: desktop, src: desktopSrc },
  } = getImageProps({ ...common, src: slide.image.url, sizes: DESKTOP_SIZES })
  const {
    props: { srcSet: mobile, ...rest },
  } = getImageProps({
    ...common,
    src: (slide.mobileImage ?? slide.image).url,
    sizes: '100vw',
    ...(first ? { fetchPriority: 'high' as const, loading: 'eager' as const } : {}),
  })
  if (first) {
    preload(rest.src, {
      as: 'image',
      fetchPriority: 'high',
      imageSizes: '100vw',
      imageSrcSet: mobile,
      media: `(max-width: ${WIDE_FROM - 1}px)`,
    })
    preload(desktopSrc, {
      as: 'image',
      fetchPriority: 'high',
      imageSizes: DESKTOP_SIZES,
      imageSrcSet: desktop,
      media: `(min-width: ${WIDE_FROM}px)`,
    })
  }
  return (
    <picture className="absolute inset-0">
      <source media={`(min-width: ${WIDE_FROM}px)`} sizes={DESKTOP_SIZES} srcSet={desktop} />
      {/* eslint-disable-next-line jsx-a11y/alt-text -- alt comes from rest */}
      <img {...rest} className="object-cover" srcSet={mobile} />
    </picture>
  )
}

// The «slide» effect: the embla carousel sideways
export function SlideTrack({
  slides,
  selected,
  emblaRef,
}: {
  slides: Slide[]
  selected: number
  emblaRef: React.RefCallback<HTMLDivElement>
}) {
  return (
    <div className="overflow-hidden lg:rounded-[var(--radius)]" ref={emblaRef}>
      <div className="flex">
        {slides.map((slide, i) => (
          <div
            aria-label={`${i + 1} з ${slides.length}`}
            aria-roledescription="slide"
            className="relative min-w-0 shrink-0 grow-0 basis-full"
            inert={i !== selected}
            key={slide.id}
            role="group"
          >
            <div className="relative aspect-4/3 overflow-hidden bg-secondary sm:aspect-[2/1] lg:aspect-[5/2] lg:rounded-[var(--radius)]">
              <SlidePicture first={i === 0} slide={slide} />
            </div>

            <div className="px-4 pt-6 lg:absolute lg:px-0 lg:inset-y-0 lg:left-10 lg:flex lg:items-center lg:pt-14 lg:pb-0">
              <div className="lg:max-w-[440px] lg:rounded-[var(--radius)] lg:bg-card lg:p-8 lg:shadow-[0_8px_30px_rgb(0_0_0/0.08)]">
                {slide.eyebrow && (
                  <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                    {slide.eyebrow}
                  </p>
                )}
                <h2 className="text-[34px] leading-[1.05] tracking-[-0.03em] text-heading lg:text-[clamp(2.5rem,1.3rem+1.6vw,3.25rem)]">
                  <Accent text={slide.heading} />
                </h2>
                {slide.text && (
                  <p className="mt-3 text-lg text-muted-foreground lg:mt-4 lg:text-base">
                    {slide.text}
                  </p>
                )}
                {slide.buttonLabel && slide.buttonUrl && (
                  <Button asChild className="mt-6 max-lg:h-12 max-lg:px-8 max-lg:text-base">
                    <Link data-floating-avoid="" href={slide.buttonUrl}>
                      {slide.buttonLabel}
                    </Link>
                  </Button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

const round =
  'flex size-9 items-center justify-center rounded-full text-heading transition-colors hover:text-primary lg:bg-card/85 lg:backdrop-blur lg:hover:bg-card'

// Pause, dots and arrows: on desktop in the hero's bottom corners beside the stories row, on phones the dots under the caption
export function Controls({
  slides,
  selected,
  autoplay,
  playing,
  onPlay,
  go,
}: {
  slides: Slide[]
  selected: number
  autoplay: number
  playing: boolean
  onPlay: () => void
  go: (to: number | 'next' | 'prev') => void
}) {
  return (
    <div className="mt-5 flex items-center justify-center px-4 pb-2 lg:justify-between lg:pointer-events-none lg:px-0 lg:pb-0 relative z-20 lg:absolute lg:inset-x-5 lg:bottom-5 lg:mt-0">
      <div className="flex items-center gap-1 lg:pointer-events-auto lg:rounded-full lg:bg-card/85 lg:p-1 lg:backdrop-blur">
        {autoplay > 0 && (
          <button
            aria-label={playing ? 'Зупинити автопрокрутку' : 'Увімкнути автопрокрутку'}
            className={cn(
              round,
              'size-8 max-lg:[&:not(:focus-visible)]:sr-only lg:bg-transparent lg:backdrop-blur-none',
            )}
            onClick={onPlay}
            type="button"
          >
            {playing ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
          </button>
        )}
        <div className="flex items-center">
          {slides.map((s, i) => (
            <button
              aria-current={i === selected ? 'true' : undefined}
              aria-label={`Слайд ${i + 1}`}
              className="group flex h-8 min-w-6 items-center justify-center px-1"
              key={s.id}
              onClick={() => go(i)}
              type="button"
            >
              <span
                className={cn(
                  'block h-2 rounded-full transition-all duration-300',
                  i === selected ? 'w-6 bg-heading' : 'w-2 bg-heading/25 group-hover:bg-heading/50',
                )}
              />
            </button>
          ))}
        </div>
      </div>
      <div className="flex gap-2 max-lg:absolute max-lg:right-4 max-lg:[&:not(:focus-within)]:sr-only lg:pointer-events-auto">
        <button
          aria-label="Попередній слайд"
          className={round}
          onClick={() => go('prev')}
          type="button"
        >
          <ArrowLeft className="size-4" />
        </button>
        <button
          aria-label="Наступний слайд"
          className={round}
          onClick={() => go('next')}
          type="button"
        >
          <ArrowRight className="size-4" />
        </button>
      </div>
    </div>
  )
}
