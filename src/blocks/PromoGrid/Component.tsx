// Promo grid block (the theme's promo-grid, row): a heading and cards side by side (a swipeable row on
// phones). Stacked: the photo, then eyebrow, heading, text and «… →»; overlay: the text on a dark shade at
// the bottom of the photo. A card with a link is one link. Uses components/Media and ../shared/SectionHeading.
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { Media } from '@/components/Media'
import type { PromoGridBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { SectionHeading } from '../shared/SectionHeading'

const ratios: Record<string, string> = {
  '1': 'aspect-square',
  '4/3': 'aspect-4/3',
  '4/5': 'aspect-4/5',
  '16/9': 'aspect-video',
}

export const PromoGridBlock: React.FC<Props> = ({ heading, cardLayout, ratio, items }) => {
  if (!items?.length) return null
  const overlay = cardLayout === 'overlay'
  const cols = items.length
  return (
    <section className="container">
      <SectionHeading heading={heading} />
      {/* Cards without links: the phone strip itself takes the focus, so a keyboard can scroll it */}
      <ul
        tabIndex={items.some((i) => i.url) ? undefined : 0}
        className={cn(
          '-mx-[clamp(1rem,4vw,3rem)] flex snap-x snap-mandatory scroll-px-[clamp(1rem,4vw,3rem)] gap-4 overflow-x-auto px-[clamp(1rem,4vw,3rem)] pb-1 scrollbar-none md:mx-0 md:grid md:overflow-visible md:px-0',
          cols >= 3 ? 'md:grid-cols-3' : 'md:grid-cols-2',
          cols === 4 && 'lg:grid-cols-4',
        )}
      >
        {items.map((item, i) => {
          const body = (
            <>
              <span
                className={cn(
                  'relative block overflow-hidden rounded-lg bg-muted',
                  ratios[ratio ?? '4/3'] ?? 'aspect-4/3',
                )}
              >
                <Media
                  fill
                  imgClassName="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  resource={item.image}
                  size="(min-width: 768px) 33vw, 80vw"
                />
              </span>
              {(item.eyebrow || item.heading || item.text || item.buttonLabel) && (
                <span
                  className={cn(
                    'grid justify-items-start gap-1',
                    overlay
                      ? 'absolute inset-x-0 bottom-0 rounded-b-(--radius) bg-linear-to-t from-black/70 via-black/40 to-transparent px-6 pt-16 pb-6'
                      : 'mt-3',
                  )}
                >
                  {item.eyebrow && (
                    <span
                      className={cn(
                        'text-xs font-semibold tracking-[0.08em] uppercase',
                        overlay ? 'text-white' : 'text-muted-foreground',
                      )}
                    >
                      {item.eyebrow}
                    </span>
                  )}
                  {item.heading && (
                    <span
                      className={cn(
                        'font-heading text-lg leading-7 font-bold tracking-[-0.025em]',
                        overlay ? 'text-white' : 'text-heading',
                      )}
                    >
                      {item.heading}
                    </span>
                  )}
                  {item.text && (
                    <span
                      className={cn('text-sm', overlay ? 'text-white/85' : 'text-muted-foreground')}
                    >
                      {item.text}
                    </span>
                  )}
                  {item.buttonLabel && (
                    <span
                      className={cn(
                        'mt-1 inline-flex items-center gap-1 text-sm font-semibold',
                        overlay ? 'text-white' : 'text-heading group-hover:text-primary',
                      )}
                    >
                      {item.buttonLabel}
                      <ArrowRight
                        aria-hidden
                        className="size-3.5 transition-transform group-hover:translate-x-0.5"
                      />
                    </span>
                  )}
                </span>
              )}
            </>
          )
          return (
            <li className="w-[80%] shrink-0 snap-start md:w-auto" key={item.id ?? i}>
              {item.url ? (
                <Link className={cn('group block', overlay && 'relative')} href={item.url}>
                  {body}
                </Link>
              ) : (
                <div className={cn('group', overlay && 'relative')}>{body}</div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
