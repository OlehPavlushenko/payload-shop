// Brands block (the theme's brands): logo tiles on the beige surface (logos at most 56px tall) linking to each
// brand's products — 3 per row on phones and up to 6 on desktop, or 3 large ones as a slider with arrows when
// there are more; muted logos are grey until hovered; the name shows when a logo is missing. Dark theme:
// logos are inverted with the hue kept. On a
// band (the block's «Фон секції») the tiles turn white. Uses components/Media and ../shared (SectionHeading, SliderSection).
import Link from 'next/link'
import React from 'react'

import { Media } from '@/components/Media'
import type { BrandsBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { SectionHeading } from '../shared/SectionHeading'
import { SliderSection } from '../shared/SliderSection'

export const BrandsBlock: React.FC<Props> = ({
  heading,
  linkLabel,
  linkUrl,
  items,
  columns,
  muted,
}) => {
  if (!items?.length) return null
  const tiles = items.map((item, i) => {
    const tile = (
      <span className="relative flex aspect-[3/2] items-center justify-center rounded-[var(--radius)] bg-muted p-4 transition-colors group-hover:bg-[color-mix(in_srgb,var(--muted)_80%,var(--foreground)_6%)] in-[.sec--band]:bg-card in-[.sec--band]:group-hover:bg-card in-[.sec--band]:group-hover:shadow-[0_8px_24px_-14px_rgb(0_0_0/0.25)]">
        {item.logo && typeof item.logo === 'object' ? (
          <span className="relative block h-full max-h-14 w-full">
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
      <SectionHeading heading={heading} href={linkUrl} linkLabel={linkLabel} />
      <ul
        className={cn(
          'grid gap-3 md:gap-4',
          columns === '3' ? 'grid-cols-2 md:grid-cols-3' : 'grid-cols-3 lg:grid-cols-6',
        )}
      >
        {tiles.map((t, i) => (
          <li key={i}>{t}</li>
        ))}
      </ul>
    </section>
  )
}
