// A section with a heading row and a horizontal slider of cards (product lists, popular categories):
// embla carousel from components/ui/carousel, prev/next buttons in the heading row on tablet and desktop,
// swipe on phones with the next card peeking. Children are the cards; itemClassName sets their width
// (firstItemClassName the first card's, e.g. a narrower summary card). `fixed`: an element that stays put while the
// cards slide — left of the slider on desktop (a quarter of the row), above it on phones and tablets.
'use client'

import { ArrowLeft, ArrowRight } from 'lucide-react'
import React from 'react'

import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from '@/components/ui/carousel'
import { cn } from '@/utilities/cn'

import { SectionHeading } from './SectionHeading'
import { plainText } from '@/components/Accent'

type Props = {
  eyebrow?: string | null
  heading?: string | null
  linkLabel?: string | null
  href?: string | null
  /** Accessible name of the slider region. */
  label: string
  itemClassName?: string
  firstItemClassName?: string
  /** Stays in place beside the slider (desktop: left quarter; smaller screens: above it). */
  fixed?: React.ReactNode
  children: React.ReactNode[]
}

export function SliderSection({
  eyebrow,
  heading,
  linkLabel,
  href,
  label,
  itemClassName,
  firstItemClassName,
  fixed,
  children,
}: Props) {
  const [api, setApi] = React.useState<CarouselApi>()
  const [canPrev, setCanPrev] = React.useState(false)
  const [canNext, setCanNext] = React.useState(false)

  React.useEffect(() => {
    if (!api) return
    const update = () => {
      setCanPrev(api.canScrollPrev())
      setCanNext(api.canScrollNext())
    }
    update()
    api.on('select', update).on('reInit', update)
    return () => {
      api.off('select', update).off('reInit', update)
    }
  }, [api])

  const slides = (
    <CarouselContent>
      {React.Children.map(children, (child, i) => (
        <CarouselItem
          className={cn(
            // Phones: ~1.8 cards — a readable card and most of the next one, so it plainly scrolls
            'basis-[56%] sm:basis-1/3 lg:basis-1/4',
            i === 0 && firstItemClassName ? firstItemClassName : itemClassName,
          )}
          key={i}
        >
          {child}
        </CarouselItem>
      ))}
    </CarouselContent>
  )

  const arrow =
    'flex size-10 items-center justify-center rounded-full border border-border bg-card text-heading transition-colors hover:border-primary hover:text-primary disabled:pointer-events-none disabled:opacity-40'

  return (
    <Carousel
      aria-label={plainText(label)}
      opts={{ align: 'start', slidesToScroll: 'auto' }}
      setApi={setApi}
    >
      <SectionHeading
        aside={
          // Arrows only when the cards overflow (one viewed product had two dead arrows); invisible keeps the row height
          <div className={cn('hidden shrink-0 gap-2 md:flex', !canPrev && !canNext && 'invisible')}>
            <button
              aria-label="Попередні"
              className={arrow}
              disabled={!canPrev}
              onClick={() => api?.scrollPrev()}
              type="button"
            >
              <ArrowLeft className="size-4" />
            </button>
            <button
              aria-label="Наступні"
              className={arrow}
              disabled={!canNext}
              onClick={() => api?.scrollNext()}
              type="button"
            >
              <ArrowRight className="size-4" />
            </button>
          </div>
        }
        eyebrow={eyebrow}
        heading={heading}
        href={href}
        linkLabel={linkLabel}
      />
      {fixed ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
          {fixed}
          <div className="min-w-0">{slides}</div>
        </div>
      ) : (
        slides
      )}
    </Carousel>
  )
}
