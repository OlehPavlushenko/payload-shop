// Brands block: logo tiles (3 per row on phones, up to 6 on desktop) linking to each brand's products; the
// name shows when a logo is missing. Dark theme: logos are inverted with the hue kept (dark logos on dark
// cards would vanish). Uses components/Media and ../shared/SectionHeading.
import Link from 'next/link'
import React from 'react'

import { Media } from '@/components/Media'
import type { BrandsBlock as Props } from '@/payload-types'

import { SectionHeading } from '../shared/SectionHeading'

export const BrandsBlock: React.FC<Props> = ({ heading, linkLabel, linkUrl, items }) => {
  if (!items?.length) return null
  return (
    <section className="container py-10 md:py-14">
      <SectionHeading heading={heading} href={linkUrl} linkLabel={linkLabel} />
      <ul className="grid grid-cols-3 gap-3 md:gap-4 lg:grid-cols-6">
        {items.map((item, i) => {
          const tile = (
            <span className="relative flex aspect-[3/2] items-center justify-center rounded-[var(--radius)] border bg-card p-4 transition-colors group-hover:border-primary">
              {item.logo && typeof item.logo === 'object' ? (
                <span className="relative block size-full">
                  <Media
                    fill
                    imgClassName="object-contain dark:invert dark:hue-rotate-180"
                    resource={item.logo}
                    size="(min-width: 1024px) 180px, 30vw"
                  />
                </span>
              ) : (
                <span className="text-center font-heading text-lg text-heading">{item.name}</span>
              )}
            </span>
          )
          return (
            <li key={item.id ?? i}>
              {item.url ? (
                <Link aria-label={item.name} className="group block" href={item.url}>
                  {tile}
                </Link>
              ) : (
                tile
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
