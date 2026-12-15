// Brands block (the theme's brands): logo tiles on the beige surface (logos at most 56px tall) linking to each
// brand's products (large tiles: a bigger logo with the brand's name under it) — 3 per row on phones and up to 6 on desktop, or 3 large ones as a slider with arrows when
// there are more; muted logos are grey until hovered; the name shows when a logo is missing. Dark theme:
// logos are inverted with the hue kept. The row of 6 is a strip: logos split by hairlines (no tiles), a soft
// fill on hover; as many columns as logos (no empty cell), on phones one row that scrolls sideways. On a band (the block's «Фон секції») the 3-column tiles turn white. Uses components/Media and ../shared (SectionHeading, SliderSection).
import Link from 'next/link'
import React from 'react'

import { Media } from '@/components/Media'
import type { BrandsBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { SectionHeading } from '../shared/SectionHeading'
import { SliderSection } from '../shared/SliderSection'

export const BrandsBlock: React.FC<Props> = ({
  eyebrow,
  heading,
  linkLabel,
  linkUrl,
  items,
  columns,
  muted,
}) => {
  if (!items?.length) return null
  // The row of 6 (no slider): a strip of logos split by hairlines, no tiles
  const strip = !(columns === '3' && items.length > 3) && columns !== '3'
  const tiles = items.map((item, i) => {
    const tile = (
      <span
        className={cn(
          'relative flex items-center justify-center transition-colors',
          strip
            ? 'h-24 bg-background px-5 group-hover:bg-muted md:h-28 md:px-7'
            : 'aspect-3/2 flex-col gap-2 rounded-(--radius) bg-muted p-4 lg:aspect-[2/1] lg:gap-3 group-hover:bg-[color-mix(in_srgb,var(--muted)_80%,var(--foreground)_6%)] in-[.sec--band]:bg-card in-[.sec--band]:group-hover:bg-card in-[.sec--band]:group-hover:shadow-[0_8px_24px_-14px_rgb(0_0_0/0.25)]',
        )}
      >
        {item.logo && typeof item.logo === 'object' ? (
          <span
            className={cn(
              'relative block w-full',
              strip ? 'h-full max-h-10 md:max-h-11' : 'h-12 max-w-[75%] sm:h-16 lg:h-20',
            )}
          >
            <Media
              fill
              imgClassName={cn(
                'object-contain transition-[filter,opacity] duration-300 dark:invert dark:hue-rotate-180',
                muted && 'opacity-70 grayscale group-hover:opacity-100 group-hover:grayscale-0',
              )}
              resource={item.logo}
              size={
                columns === '3'
                  ? '(min-width: 768px) 400px, 45vw'
                  : '(min-width: 1024px) 180px, 30vw'
              }
            />
          </span>
        ) : (
          <span className="text-center font-heading text-lg text-heading">{item.name}</span>
        )}
        {/* Large tiles: the brand's name under a bigger logo (a small logo alone left the tile looking empty) */}
        {!strip && item.logo && typeof item.logo === 'object' && item.name && (
          <span className="text-sm font-medium text-muted-foreground transition-colors group-hover:text-heading">
            {item.name}
          </span>
        )}
      </span>
    )
    return item.url ? (
      <Link aria-label={item.name} className="group block" href={item.url} key={item.id ?? i}>
        {tile}
      </Link>
    ) : (
      <React.Fragment key={item.id ?? i}>{tile}</React.Fragment>
    )
  })

  if (columns === '3' && items.length > 3) {
    return (
      <section className="container">
        <SliderSection
          eyebrow={eyebrow}
          heading={heading}
          href={linkUrl}
          itemClassName="basis-[80%] sm:basis-1/2 md:basis-1/3 lg:basis-1/3"
          label={heading || 'Бренди'}
          linkLabel={linkLabel}
        >
          {tiles}
        </SliderSection>
      </section>
    )
  }

  return (
    <section className="container">
      <SectionHeading eyebrow={eyebrow} heading={heading} href={linkUrl} linkLabel={linkLabel} />
      <ul
        className={cn(
          strip
            ? '-mx-[clamp(1rem,4vw,3rem)] flex snap-x overflow-x-auto border-y scrollbar-none lg:mx-0 lg:grid lg:grid-cols-(--n) lg:overflow-visible [&::-webkit-scrollbar]:hidden'
            : 'grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4',
        )}
        style={
          strip
            ? ({
                '--n': `repeat(${Math.min(items.length, 6)},minmax(0,1fr))`,
              } as React.CSSProperties)
            : undefined
        }
      >
        {tiles.map((t, i) => (
          <li
            className={
              strip
                ? 'w-[38%] shrink-0 snap-start border-l first:border-l-0 sm:w-1/4 lg:w-auto'
                : undefined
            }
            key={i}
          >
            {t}
          </li>
        ))}
      </ul>
    </section>
  )
}
