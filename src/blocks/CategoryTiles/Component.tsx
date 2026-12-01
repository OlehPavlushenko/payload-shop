// Category tiles block («Що вам потрібно сьогодні?»): tinted tiles (2×2 on phones, 4 in a row on desktop),
// each a link to its category with an icon, description, the live count of published products («23 товари»)
// and a round arrow. Tints come from data; in the dark theme they are mixed into the card colour so text stays
// readable. Uses the Payload Local API (count), ../shared (icons, heading), lib/plural.
import configPromise from '@payload-config'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { getPayload } from 'payload'
import React from 'react'

import { pluralUk } from '@/lib/plural'
import type { CategoryTilesBlock as Props } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { BlockIcon } from '../shared/icons'
import { categoryHref, SectionHeading } from '../shared/SectionHeading'

export const CategoryTilesBlock: React.FC<Props> = async ({ heading, linkLabel, linkUrl, tiles }) => {
  if (!tiles?.length) return null
  const payload = await getPayload({ config: configPromise })

  const counts = await Promise.all(
    tiles.map(async (tile) => {
      const id = typeof tile.category === 'object' ? tile.category?.id : tile.category
      if (!id) return 0
      const { totalDocs } = await payload.count({
        collection: 'products',
        overrideAccess: false,
        where: { and: [{ categories: { in: [id] } }, { _status: { equals: 'published' } }] },
      })
      return totalDocs
    }),
  )

  return (
    <section className="container py-10 md:py-14">
      <SectionHeading heading={heading} href={linkUrl || '/shop'} linkLabel={linkLabel} />
      <ul className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4">
        {tiles.map((tile, i) => (
          <li key={tile.id ?? i}>
            <Link
              className={cn(
                'group flex h-full min-h-[200px] flex-col rounded-[var(--radius)] p-4 transition-shadow hover:shadow-[0_8px_30px_rgb(0_0_0/0.07)] sm:p-6 md:min-h-[260px] lg:p-8',
                tile.tint
                  ? 'bg-[var(--tint)] dark:bg-[color-mix(in_oklab,var(--tint)_20%,var(--card))]'
                  : 'bg-secondary',
              )}
              href={categoryHref(tile.category)}
              style={tile.tint ? ({ '--tint': tile.tint } as React.CSSProperties) : undefined}
            >
              <span className="flex size-10 items-center justify-center rounded-full bg-card text-heading md:size-11">
                <BlockIcon className="size-[18px]" name={tile.icon} />
              </span>
              <h3 className="mt-6 text-xl text-heading md:mt-8 md:text-2xl">{tile.title}</h3>
              {tile.text && (
                <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-muted-foreground md:text-sm">
                  {tile.text}
                </p>
              )}
              <div className="mt-auto flex items-center justify-between gap-2 pt-5">
                <span className="text-xs font-semibold tracking-[0.04em] text-heading uppercase md:text-[13px]">
                  {counts[i]} {pluralUk(counts[i], ['товар', 'товари', 'товарів'])}
                </span>
                <span
                  aria-hidden
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors group-hover:bg-primary-hover md:size-10"
                >
                  <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
