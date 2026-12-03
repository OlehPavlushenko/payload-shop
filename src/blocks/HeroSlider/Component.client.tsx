// Hero slider (client): full-width slides with a caption card over the photo on desktop and the caption under
// the photo on phones; autoplay with a pause button (off for prefers-reduced-motion, paused on hover/focus),
// dots and arrows, ←/→ keys. Two effects (block setting): «fade» (default) — the slides lie on top of each other;
// the new one fades in OVER the previous one, which stays fully visible (and keeps its slow zoom) until the new one
// is opaque, so there is no dim flash and no jerk; the photo zooms out gently (Ken Burns 1.06 → 1); text goes
// first: the old caption card lifts away (0.3 s), the photos dissolve, then the new card rises in (from 0.7 s); swipe on touch; «slide» — the embla carousel sideways. Fixed aspect boxes per breakpoint so nothing jumps; a desktop and an optional
// phone image via <picture> (next/image getImageProps). Uses embla-carousel-react and lucide-react.
'use client'

import useEmblaCarousel from 'embla-carousel-react'
import { ArrowLeft, ArrowRight, Pause, Play } from 'lucide-react'
import { getImageProps } from 'next/image'
import Link from 'next/link'
import React from 'react'

import { Button } from '@/components/ui/button'
import { cn } from '@/utilities/cn'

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

function SlidePicture({ slide, first }: { slide: Slide; first: boolean }) {
  const common = { alt: slide.image.alt || slide.heading, fill: true as const }
  const {
    props: { srcSet: desktop },
  } = getImageProps({ ...common, src: slide.image.url, sizes: '(min-width: 1376px) 1312px, 100vw' })
  const {
    props: { srcSet: mobile, ...rest },
  } = getImageProps({
    ...common,
    src: (slide.mobileImage ?? slide.image).url,
    sizes: '100vw',
    ...(first ? { fetchPriority: 'high' as const, loading: 'eager' as const } : {}),
  })
  return (
    <picture>
      <source
        media="(min-width: 1024px)"
        srcSet={desktop}
        sizes="(min-width: 1376px) 1312px, 100vw"
      />
      {/* eslint-disable-next-line jsx-a11y/alt-text -- alt comes from rest */}
      <img {...rest} className="object-cover" srcSet={mobile} />
    </picture>
  )
}

const FADE_MS = 1100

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
  // The slide that was shown before (fade): kept opaque under the incoming one until its fade-in is over
  const [prev, setPrev] = React.useState<number | null>(null)
  const shown = React.useRef(0)
  React.useEffect(() => {
    if (!fade || shown.current === selected) return
    setPrev(shown.current)
    shown.current = selected
    const t = window.setTimeout(() => setPrev(null), FADE_MS + 100)
    return () => window.clearTimeout(t)
  }, [fade, selected])
  // One way to move for both effects
  const go = React.useCallback(
    (to: number | 'next' | 'prev') => {
      if (!fade) {
        if (to === 'next') api?.scrollNext()
        else if (to === 'prev') api?.scrollPrev()
        else api?.scrollTo(to)
        return
      }
      setSelected((cur) =>
        to === 'next'
          ? (cur + 1) % slides.length
          : to === 'prev'
            ? (cur - 1 + slides.length) % slides.length
            : to,
      )
    },
    [api, fade, slides.length],
  )
  const touchX = React.useRef<number | null>(null)
  const [playing, setPlaying] = React.useState(autoplay > 0)
  const [hovered, setHovered] = React.useState(false)
  const [focused, setFocused] = React.useState(false)

  React.useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) setPlaying(false)
  }, [])

  React.useEffect(() => {
    if (!api || fade) return
    const onSelect = () => setSelected(api.selectedScrollSnap())
    onSelect()
    api.on('select', onSelect).on('reInit', onSelect)
    return () => {
      api.off('select', onSelect).off('reInit', onSelect)
    }
  }, [api])

  // Restart the timer after every slide change so a manual click gets the full interval.
  React.useEffect(() => {
    if (!many || !playing || hovered || focused || autoplay <= 0) return
    const t = window.setTimeout(() => go('next'), autoplay * 1000)
    return () => window.clearTimeout(t)
  }, [go, many, playing, hovered, focused, autoplay, selected])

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
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setFocused(false)
      }}
      onFocus={() => setFocused(true)}
      onKeyDown={onKeyDown}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      role="region"
    >
      {fade ? (
        // Stacked slides cross-fading in one grid cell; the photo zooms out slowly while shown
        <div
          className="grid"
          onTouchEnd={(e) => {
            const dx = e.changedTouches[0].clientX - (touchX.current ?? e.changedTouches[0].clientX)
            if (Math.abs(dx) > 40) go(dx < 0 ? 'next' : 'prev')
            touchX.current = null
          }}
          onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
        >
          {slides.map((slide, i) => {
            const current = i === selected
            const under = i === prev && !current
            // Current and the one under it keep their zoom running; the hidden ones wait at 1.06 for their turn
            const live = current || under
            return (
            <div
              aria-hidden={!current}
              aria-label={`${i + 1} з ${slides.length}`}
              aria-roledescription="slide"
              className={cn(
                // Own background: the incoming slide covers the old caption too (it sits under the photo on phones)
                'relative bg-background [grid-area:1/1]',
                current
                  ? 'z-20 opacity-100 transition-opacity ease-[cubic-bezier(0.4,0,0.2,1)] motion-reduce:transition-none'
                  : under
                    ? 'pointer-events-none z-10 opacity-100'
                    : 'pointer-events-none z-0 opacity-0',
              )}
              inert={!current}
              key={slide.id}
              role="group"
              style={current ? { transitionDuration: `${FADE_MS}ms` } : undefined}
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-secondary sm:aspect-[2/1] lg:aspect-[5/2] lg:rounded-[var(--radius)]">
                <div
                  className={cn(
                    'absolute inset-0 ease-out motion-reduce:!scale-100 motion-reduce:transition-none',
                    live ? 'scale-100' : 'scale-[1.06]',
                  )}
                  style={{
                    transitionProperty: 'transform',
                    transitionDuration: live ? `${Math.max(autoplay, 6) + 3}s` : '0s',
                  }}
                >
                  <SlidePicture first={i === 0} slide={slide} />
                </div>
              </div>

              <div className="px-4 pt-6 lg:absolute lg:px-0 lg:inset-y-0 lg:left-10 lg:flex lg:items-center lg:pt-14 lg:pb-0">
                <div
                  className={cn(
                    'ease-out motion-reduce:transition-none lg:max-w-[440px] lg:rounded-[var(--radius)] lg:bg-card lg:p-8 lg:shadow-[0_8px_30px_rgb(0_0_0/0.08)]',
                    current
                      ? 'translate-y-0 opacity-100 transition-[opacity,transform] delay-[700ms] duration-700'
                      : under
                        ? '-translate-y-2 opacity-0 transition-[opacity,transform] duration-300'
                        : 'translate-y-5 opacity-0',
                  )}
                >
                  {slide.eyebrow && (
                    <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                      {slide.eyebrow}
                    </p>
                  )}
                  <h2 className="text-[36px] leading-[1.1] text-heading">{slide.heading}</h2>
                  {slide.text && (
                    <p className="mt-3 text-lg text-muted-foreground lg:mt-4 lg:text-base">
                      {slide.text}
                    </p>
                  )}
                  {slide.buttonLabel && slide.buttonUrl && (
                    <Button asChild className="mt-6 max-lg:h-12 max-lg:px-8 max-lg:text-base">
                      <Link href={slide.buttonUrl}>{slide.buttonLabel}</Link>
                    </Button>
                  )}
                </div>
              </div>
            </div>
            )
          })}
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
                <div className="relative aspect-[4/3] overflow-hidden bg-secondary sm:aspect-[2/1] lg:aspect-[5/2] lg:rounded-[var(--radius)]">
                  <SlidePicture first={i === 0} slide={slide} />
                </div>

                <div className="px-4 pt-6 lg:absolute lg:px-0 lg:inset-y-0 lg:left-10 lg:flex lg:items-center lg:pt-14 lg:pb-0">
                  <div className="lg:max-w-[440px] lg:rounded-[var(--radius)] lg:bg-card lg:p-8 lg:shadow-[0_8px_30px_rgb(0_0_0/0.08)]">
                    {slide.eyebrow && (
                      <p className="mb-3 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
                        {slide.eyebrow}
                      </p>
                    )}
                    <h2 className="text-[36px] leading-[1.1] text-heading">{slide.heading}</h2>
                    {slide.text && (
                      <p className="mt-3 text-lg text-muted-foreground lg:mt-4 lg:text-base">
                        {slide.text}
                      </p>
                    )}
                    {slide.buttonLabel && slide.buttonUrl && (
                      <Button asChild className="mt-6 max-lg:h-12 max-lg:px-8 max-lg:text-base">
                        <Link href={slide.buttonUrl}>{slide.buttonLabel}</Link>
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
        <div className="mt-6 flex items-center justify-between px-4 pb-2 lg:pointer-events-none lg:px-0 lg:pb-0 relative z-20 lg:absolute lg:inset-x-5 lg:bottom-5 lg:mt-0">
          <div className="flex items-center gap-1 lg:pointer-events-auto lg:rounded-full lg:bg-card/85 lg:p-1 lg:backdrop-blur">
            {autoplay > 0 && (
              <button
                aria-label={playing ? 'Зупинити автопрокрутку' : 'Увімкнути автопрокрутку'}
                className={cn(round, 'size-8 lg:bg-transparent lg:backdrop-blur-none')}
                onClick={() => setPlaying((p) => !p)}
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
                  className="group flex h-8 items-center px-1"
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
          <div className="flex gap-2 lg:pointer-events-auto">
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
