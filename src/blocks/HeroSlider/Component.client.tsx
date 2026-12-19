// Hero slider (client): on desktop a split — the caption on a beige panel (left 40%), the photo whole on the right
// (60%, 3:2, so the products are never covered) and the caption under
// the photo on phones; autoplay with a pause button (off for prefers-reduced-motion, paused on hover/focus,
// stopped for good once the buyer touches it), dots and arrows, ←/→ keys. On phones only the dots show: the pause
// button and arrows stay in the tab order for the keyboard and screen readers and appear when focused. Two effects (block setting):
// - «fade» (default): one motion for the photo and the text. The new photo is uncovered over the previous one by an
//   edge that moves the same way and at the same pace as the caption (no see-through mix of two photos — the old
//   crossfade looked like a double exposure), then a gentle zoom-out. Each slide
//   has its own caption card, and the whole card slides like a carousel: the new card pushes the old one out past
//   the photo's edge, both moving together without overlapping (the direction follows the arrow / dot; Web
//   Animations API, nothing in the CSS build). On desktop each card is as tall as its text; on phones the captions share one grid cell under the
//   photo, so the block is as tall as the longest one and nothing below jumps. Swipe on touch.
// - «slide»: the embla carousel sideways.
// Desktop bottom edge: the stories row (blocks/Stories) rides over the hero's lowest 88 px in the middle, the dots
// sit in its left corner and the arrows in its right one; so the caption is centred ABOVE that strip (pb) and the
// hero is never shorter than its caption + the strip (height: the 3:2 photo, at least 500 px; at 1024–1200 px 3:2 alone is too low and the
// caption ran into the stories and the dots).
// Fixed aspect boxes per breakpoint; a desktop and an optional phone image (below 640 px) via <picture> (positioned, so the fill image has a positioned parent; next/image
// getImageProps). React never preloads an <img> inside <picture>, so the first slide preloads both of its pictures
// itself (react-dom preload with media: each screen fetches only its own) — it is the page's LCP. Uses embla-carousel-react, lucide-react and utilities/useBrowser (reduced motion).
'use client'

import useEmblaCarousel from 'embla-carousel-react'
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react'
import { getImageProps } from 'next/image'
import Link from 'next/link'
import React from 'react'
import { preload } from 'react-dom'

import { Button } from '@/components/ui/button'
import { cn } from '@/utilities/cn'

import { useBuilderSlide } from './useBuilderSlide'
import { useMediaQuery } from '@/utilities/useBrowser'
import { Accent, plainText } from '@/components/Accent'

export type Slide = {
  id: string
  image: { url: string; alt: string }
  mobileImage: { url: string; alt: string } | null
  eyebrow: string | null
  heading: string
  text: string | null
  buttonLabel: string | null
  buttonUrl: string | null
}

// The desktop picture from 640 px: tablets show the photo full width in a 2:1 box, where the phone picture (often
// ~770 px wide or portrait) was blurry or cropped hard
const WIDE_FROM = 640
const DESKTOP_SIZES = '(min-width: 1376px) 790px, (min-width: 1024px) 58vw, 100vw'

function SlidePicture({ slide, first }: { slide: Slide; first: boolean }) {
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

// The move (photo edge and caption); the previous photo stays under the new one until it ends
const MOVE_MS = 760
const FADE_MS = MOVE_MS

export function HeroSliderClient({
  slides,
  autoplay,
  effect = 'fade',
}: {
  slides: Slide[]
  autoplay: number
  effect?: 'fade' | 'slide'
}) {
  const many = slides.length > 1
  const fade = effect === 'fade'
  const [emblaRef, api] = useEmblaCarousel({ loop: many, duration: 30, active: !fade })
  const [selected, setSelected] = React.useState(0)
  // Which way the text slides: 1 — forward (comes from the right), -1 — back
  const [dir, setDir] = React.useState(1)
  // No caption animation on the first paint
  const [moved, setMoved] = React.useState(false)
  // The slide that was shown before (fade): kept opaque under the incoming one until its fade-in is over
  const [prev, setPrev] = React.useState<number | null>(null)
  // Set together with the new slide (go), so the old photo never drops out for a frame; cleared when the new photo
  // has covered it (or by this timer, if there was no animation)
  React.useEffect(() => {
    if (prev === null) return
    const t = window.setTimeout(() => setPrev(null), FADE_MS * 3)
    return () => window.clearTimeout(t)
  }, [prev, selected])
  // One way to move for both effects
  const go = React.useCallback(
    (to: number | 'next' | 'prev') => {
      if (!fade) {
        if (to === 'next') api?.scrollNext()
        else if (to === 'prev') api?.scrollPrev()
        else api?.scrollTo(to)
        return
      }
      const cur = selected
      const next =
        to === 'next'
          ? (cur + 1) % slides.length
          : to === 'prev'
            ? (cur - 1 + slides.length) % slides.length
            : to
      if (next === cur) return
      setMoved(true)
      setPrev(cur)
      setDir(to === 'prev' || (typeof to === 'number' && to < cur) ? -1 : 1)
      setSelected(next)
    },
    [api, fade, selected, slides.length],
  )
  const touchX = React.useRef<number | null>(null)
  // The caption text slides: the old one leaves to one side, the new one comes in from the other
  const captions = React.useRef<(HTMLDivElement | null)[]>([])
  const photos = React.useRef<(HTMLDivElement | null)[]>([])
  const lastCaption = React.useRef(0)
  // Layout effect: the new photo must be clipped before the first paint, or it flashes in whole
  React.useLayoutEffect(() => {
    const from = lastCaption.current
    lastCaption.current = selected
    if (!fade || !moved || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const out = captions.current[from]
    const inn = captions.current[selected]
    if (!inn) return
    // Like a carousel: the new card pushes the old one out past the photo's edge (both move together, no overlap)
    const dx = dir * (inn.offsetLeft + inn.offsetWidth + 24)
    const timing = { duration: MOVE_MS, easing: 'cubic-bezier(0.65, 0, 0.25, 1)' }
    // The photo: its edge sweeps in from the same side as the caption, in step with it
    const photo = photos.current[selected]
    if (photo) {
      photo.getAnimations().forEach((a) => a.cancel())
      photo
        .animate(
          [
            { clipPath: dir > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)' },
            { clipPath: 'inset(0 0 0 0)' },
          ],
          timing,
        )
        .finished.then(
          () => setPrev((p) => (p === from ? null : p)),
          () => {}, // cancelled by the next move
        )
    }
    if (out && out !== inn) {
      out.getAnimations().forEach((a) => a.cancel())
      out.animate(
        [
          { opacity: 1, transform: 'none' },
          { opacity: 1, offset: 0.5 },
          { opacity: 0, transform: `translateX(${-dx}px)` },
        ],
        { ...timing, fill: 'forwards' },
      )
    }
    inn.getAnimations().forEach((a) => a.cancel())
    inn.animate(
      [
        { opacity: 0, transform: `translateX(${dx}px)` },
        { opacity: 1, offset: 0.35 },
        { opacity: 1, transform: 'none' },
      ],
      { ...timing, fill: 'backwards' },
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per move
  }, [selected])
  // Autoplay until the visitor stops it (or asks for less motion: then off until they start it)
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const [playChoice, setPlayChoice] = React.useState<boolean | null>(null)
  const playing = playChoice ?? (autoplay > 0 && !reduceMotion)
  const [hovered, setHovered] = React.useState(false)
  const [focused, setFocused] = React.useState(false)

  React.useEffect(() => {
    if (!api || fade) return
    const onSelect = () => setSelected(api.selectedScrollSnap())
    onSelect()
    api.on('select', onSelect).on('reInit', onSelect)
    return () => {
      api.off('select', onSelect).off('reInit', onSelect)
    }
  }, [api, fade])

  // The page builder shows the slide whose row is open (./useBuilderSlide)
  const { root, held } = useBuilderSlide(go)
  // Restart the timer after every slide change so a manual click gets the full interval.
  React.useEffect(() => {
    if (!many || !playing || hovered || focused || held || autoplay <= 0) return
    const t = window.setTimeout(() => go('next'), autoplay * 1000)
    return () => window.clearTimeout(t)
  }, [go, many, playing, hovered, focused, held, autoplay, selected])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      go('prev')
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      go('next')
    }
  }

  const round =
    'flex size-9 items-center justify-center rounded-full text-heading transition-colors hover:text-primary lg:bg-card/85 lg:backdrop-blur lg:hover:bg-card'

  return (
    <div
      aria-label="Головні пропозиції"
      aria-roledescription="carousel"
      // Not a scroll anchor: swapping slides must never make the browser nudge the page (the header reacts to that)
      className="relative [overflow-anchor:none]"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setFocused(false)
      }}
      onFocus={() => setFocused(true)}
      onKeyDown={onKeyDown}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      ref={root}
      role="region"
    >
      {fade ? (
        <div
          className="relative"
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0].clientX - (touchX.current ?? e.changedTouches[0].clientX)
            if (Math.abs(dx) > 40) go(dx < 0 ? 'next' : 'prev')
            touchX.current = null
          }}
          onTouchStart={(e) => {
            touchX.current = e.touches[0].clientX
            setPlayChoice(false)
          }}
        >
          {/* Photos: stacked, the new one is uncovered over the previous one */}
          <div className="relative aspect-4/3 overflow-hidden bg-secondary sm:aspect-[2/1] lg:ml-[40%] lg:aspect-auto lg:h-[clamp(500px,calc(40vw-38px),640px)] lg:rounded-[var(--radius)] lg:rounded-l-none">
            {slides.map((slide, i) => {
              const current = i === selected
              const under = i === prev && !current
              const live = current || under
              return (
                <div
                  aria-hidden
                  className={cn(
                    'absolute inset-0',
                    current ? 'z-20 opacity-100' : under ? 'z-10 opacity-100' : 'z-0 opacity-0',
                  )}
                  key={slide.id}
                  ref={(el) => {
                    photos.current[i] = el
                  }}
                >
                  <div
                    className={cn(
                      'absolute inset-0 ease-out motion-reduce:!scale-100 motion-reduce:transition-none',
                      live ? 'scale-100' : 'scale-[1.05]',
                    )}
                    style={{
                      transitionProperty: 'transform',
                      transitionDuration: live ? `${Math.max(autoplay, 6) + 3}s` : '0s',
                    }}
                  >
                    <SlidePicture first={i === 0} slide={slide} />
                  </div>
                </div>
              )
            })}
          </div>

          {/* Captions: each slide has its own card; the whole card slides in from the side the buyer moves to.
              Desktop: the cards sit over the photo (clipped by its rounded box), each as tall as its text.
              Phone: under the photo in one grid cell (as tall as the longest, so nothing below jumps). */}
          <div className="relative z-20 overflow-hidden px-4 pt-6 lg:pointer-events-none lg:absolute lg:inset-0 lg:right-auto lg:w-[40%] lg:rounded-[var(--radius)] lg:rounded-r-none lg:bg-secondary lg:px-0 lg:pt-0">
            <div className="grid lg:h-full lg:items-center lg:pt-8 lg:pr-10 lg:pb-[108px] lg:pl-14">
              {slides.map((slide, i) => {
                const current = i === selected
                const under = i === prev && !current
                return (
                  <div
                    aria-hidden={!current}
                    aria-label={`${i + 1} з ${slides.length}`}
                    aria-roledescription="slide"
                    className={cn(
                      // Phones: the cell is as tall as the longest caption; a shorter one sits in its middle, so the spare
                      // room splits above and below instead of one empty band
                      'flex flex-col items-start justify-center [grid-area:1/1]',
                      current
                        ? 'z-10 lg:pointer-events-auto'
                        : under
                          ? 'pointer-events-none'
                          : 'pointer-events-none invisible opacity-0',
                    )}
                    inert={!current}
                    key={slide.id}
                    role="group"
                    ref={(el) => {
                      captions.current[i] = el
                    }}
                  >
                    {slide.eyebrow && (
                      <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                        {slide.eyebrow}
                      </p>
                    )}
                    <h2 className="text-[34px] leading-[1.05] tracking-[-0.03em] text-heading text-balance lg:text-[clamp(2.25rem,0.6rem+2.8vw,4rem)]">
                      <Accent text={slide.heading} />
                    </h2>
                    {slide.text && (
                      <p className="mt-3 text-lg text-pretty text-muted-foreground lg:mt-4 lg:text-lg">
                        {slide.text}
                      </p>
                    )}
                    {slide.buttonLabel && slide.buttonUrl && (
                      <Button asChild className="mt-7 h-12 px-8 text-base">
                        <Link data-floating-avoid="" href={slide.buttonUrl}>
                          {slide.buttonLabel}
                        </Link>
                      </Button>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      ) : (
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
      )}

      {many && (
        <div className="mt-5 flex items-center justify-center px-4 pb-2 lg:justify-between lg:pointer-events-none lg:px-0 lg:pb-0 relative z-20 lg:absolute lg:inset-x-5 lg:bottom-5 lg:mt-0">
          <div className="flex items-center gap-1 lg:pointer-events-auto lg:rounded-full lg:bg-card/85 lg:p-1 lg:backdrop-blur">
            {autoplay > 0 && (
              <button
                aria-label={playing ? 'Зупинити автопрокрутку' : 'Увімкнути автопрокрутку'}
                className={cn(
                  round,
                  'size-8 max-lg:[&:not(:focus-visible)]:sr-only lg:bg-transparent lg:backdrop-blur-none',
                )}
                onClick={() => setPlayChoice(!playing)}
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
                      i === selected
                        ? 'w-6 bg-heading'
                        : 'w-2 bg-heading/25 group-hover:bg-heading/50',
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
      )}
    </div>
  )
}
