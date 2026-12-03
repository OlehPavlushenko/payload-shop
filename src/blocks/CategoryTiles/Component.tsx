// Category tiles block («Що вам потрібно сьогодні?»): photo tiles that link to their categories. Desktop: 4 in a
// row, a 4:3 photo on the tile's tint, the name, a short description, the live count of published products
// («23 товари») and a quiet round arrow (neutral — green is kept for actions). Phones: compact 2×2 cards (a small
// photo, the name and the count) so the whole block fits in ~200 px. The photo is the category's own, else the
// first photo of its first published product. Uses the Payload Local API, components/Media, ../shared, lib/plural.
import configPromise from '@payload-config'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { getPayload, type Where } from 'payload'
import React from 'react'

import { Media } from '@/components/Media'
import { pluralUk } from '@/lib/plural'
import type { CategoryTilesBlock as Props, Media as MediaDoc } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { categoryHref, SectionHeading } from '../shared/SectionHeading'

const asMedia = (m: unknown): MediaDoc | null =>
  m && typeof m === 'object' && (m as MediaDoc).url ? (m as MediaDoc) : null

export const CategoryTilesBlock: React.FC<Props> = async ({ heading, linkLabel, linkUrl, tiles }) => {
  if (!tiles?.length) return null
  const payload = await getPayload({ config: configPromise })

  const info = await Promise.all(
    tiles.map(async (tile) => {
      const cat = typeof tile.category === 'object' ? tile.category : null
      const id = cat?.id ?? (typeof tile.category === 'number' ? tile.category : null)
      if (!id) return { count: 0, image: null }
      const published: Where = { and: [{ categories: { in: [id] } }, { _status: { equals: 'published' } }] }
      const [{ totalDocs }, image] = await Promise.all([
        payload.count({ collection: 'products', overrideAccess: false, where: published }),
        (async () => {
          const own = asMedia(cat?.image)
          if (own) return own
          if (typeof cat?.image === 'number') {
            const m = await payload.findByID({ collection: 'media', id: cat.image, depth: 0 }).catch(() => null)
            if (asMedia(m)) return m as MediaDoc
          }
          const { docs } = await payload.find({
            collection: 'products',
            depth: 1,
            limit: 1,
            overrideAccess: false,
            pagination: false,
            where: published,
            select: { gallery: true },
          })
          return asMedia(docs[0]?.gallery?.[0]?.image)
        })(),
      ])
      return { count: totalDocs, image }
    }),
  )

  return (
    <section className="container">
      <SectionHeading heading={heading} href={linkUrl || '/shop'} linkLabel={linkLabel} />
      <ul className="grid grid-cols-2 gap-2.5 md:gap-4 lg:grid-cols-4">
        {tiles.map((tile, i) => {
          const { count, image } = info[i]
          return (
            <li key={tile.id ?? i}>
              <Link
                className="group flex h-full items-center gap-3 overflow-hidden rounded-[var(--radius)] border bg-card p-2 transition-shadow hover:shadow-[0_8px_30px_rgb(0_0_0/0.07)] md:flex-col md:items-stretch md:gap-0 md:p-0"
                href={categoryHref(tile.category)}
              >
                <span
                  className={cn(
                    'relative size-14 shrink-0 overflow-hidden rounded-[calc(var(--radius)-4px)] md:aspect-[4/3] md:size-auto md:w-full md:rounded-none',
                    tile.tint
                      ? 'bg-[var(--tint)] dark:bg-[color-mix(in_oklab,var(--tint)_20%,var(--card))]'
                      : 'bg-secondary',
                  )}
                  style={tile.tint ? ({ '--tint': tile.tint } as React.CSSProperties) : undefined}
                >
                  {image && (
                    <Media
                      fill
                      imgClassName="object-cover transition duration-700 group-hover:scale-[1.04]"
                      resource={image}
                      size="(min-width: 1024px) 25vw, (min-width: 768px) 50vw, 56px"
                    />
                  )}
                </span>
                <span className="flex min-w-0 flex-1 flex-col md:p-5 lg:p-6">
                  <span className="truncate text-[15px] leading-tight font-semibold text-heading md:text-xl">
                    {tile.title}
                  </span>
                  {tile.text && (
                    <span className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground max-md:hidden">
                      {tile.text}
                    </span>
                  )}
                  <span className="mt-1 flex items-center justify-between gap-2 md:mt-auto md:pt-4">
                    <span className="text-xs text-muted-foreground md:text-[13px] md:font-semibold md:tracking-[0.04em] md:text-heading md:uppercase">
                      {count} {pluralUk(count, ['товар', 'товари', 'товарів'])}
                    </span>
                    <span
                      aria-hidden
                      className="hidden size-9 shrink-0 items-center justify-center rounded-full border text-heading transition-colors group-hover:border-heading group-hover:bg-heading group-hover:text-background md:flex"
                    >
                      <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
