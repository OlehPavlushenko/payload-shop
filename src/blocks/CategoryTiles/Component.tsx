// Category tiles block («Що вам потрібно сьогодні?»): photo tiles that link to their categories. Desktop: 4 in a
// row, a 4:3 photo on the tile's tint, the name, a short description, the live count of published products
// («23 товари») and a quiet round arrow (neutral — green is kept for actions). Phones: compact 2×2 cards (a small
// photo, the name and the count) so the whole block fits in ~200 px. The photo is the category's own, else the
// first photo of its first published product. «Бенто» (layout: bento): the first tile big (2×2 of a 4-column grid),
// the rest around it, the photo filling each tile and the name on a small frosted plate in the bottom corner — the description on the big
// one only; phones: the big tile full width, the rest in a row under it. Uses the Payload Local API, components/Media, ../shared, lib/plural.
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

export const CategoryTilesBlock: React.FC<Props> = async ({
  eyebrow,
  heading,
  linkLabel,
  linkUrl,
  tiles,
  layout,
}) => {
  if (!tiles?.length) return null
  const payload = await getPayload({ config: configPromise })

  const info = await Promise.all(
    tiles.map(async (tile) => {
      const cat = typeof tile.category === 'object' ? tile.category : null
      const id = cat?.id ?? (typeof tile.category === 'number' ? tile.category : null)
      if (!id) return { count: 0, image: null }
      const published: Where = {
        and: [{ categories: { in: [id] } }, { _status: { equals: 'published' } }],
      }
      const [{ totalDocs }, image] = await Promise.all([
        payload.count({ collection: 'products', overrideAccess: false, where: published }),
        (async () => {
          const own = asMedia(cat?.image)
          if (own) return own
          if (typeof cat?.image === 'number') {
            const m = await payload
              .findByID({ collection: 'media', id: cat.image, depth: 0 })
              .catch(() => null)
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

  if (layout === 'bento')
    return (
      <section className="container">
        <SectionHeading eyebrow={eyebrow} heading={heading} href={linkUrl || '/shop'} linkLabel={linkLabel} />
        <ul className="grid grid-cols-6 gap-2.5 md:gap-4 lg:auto-rows-[minmax(0,260px)] lg:grid-cols-4">
          {tiles.map((tile, i) => (
            <li className={bentoSpan(i, tiles.length)} key={tile.id ?? i}>
              <BentoTile big={i === 0} count={info[i].count} image={info[i].image} tile={tile} />
            </li>
          ))}
        </ul>
      </section>
    )

  return (
    <section className="container">
      <SectionHeading eyebrow={eyebrow} heading={heading} href={linkUrl || '/shop'} linkLabel={linkLabel} />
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

type Tile = NonNullable<Props['tiles']>[number]

/** Grid cells of tile i of n. Desktop (4 columns): the first 2×2; with 3 tiles the other two are wide, with 4 the
 *  second is wide, else single cells. Phones (6 columns): the first full width, the rest 3 or 2 per row. */
function bentoSpan(i: number, n: number): string {
  if (i === 0) return 'col-span-6 lg:col-span-2 lg:row-span-2'
  const rest = n - 1
  const phone = rest % 3 === 0 ? 'col-span-2' : 'col-span-3'
  const wide = n === 3 || (n === 4 && i === 1)
  return cn(phone, wide ? 'lg:col-span-2' : 'lg:col-span-1')
}

function BentoTile({
  tile,
  image,
  count,
  big,
}: {
  tile: Tile
  image: MediaDoc | null
  count: number
  big: boolean
}) {
  return (
    <Link
      className={cn(
        'group relative flex h-full overflow-hidden rounded-[calc(var(--radius)*1.6)] max-lg:aspect-square',
        big && 'max-lg:aspect-[16/10]',
        tile.tint ? 'bg-[var(--tint)]' : 'bg-secondary',
      )}
      href={categoryHref(tile.category)}
      style={tile.tint ? ({ '--tint': tile.tint } as React.CSSProperties) : undefined}
    >
      {image && (
        <Media
          fill
          imgClassName="object-cover transition duration-700 group-hover:scale-[1.04]"
          resource={image}
          size={big ? '(min-width: 1024px) 50vw, 100vw' : '(min-width: 1024px) 25vw, 33vw'}
        />
      )}
      {/* The name on a small frosted plate in the corner: readable on any photo, covers little of it */}
      <span
        className={cn(
          'absolute bottom-0 left-0 flex max-w-[calc(100%-1rem)] items-center gap-3 rounded-[var(--radius)] bg-card/88 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.3)] backdrop-blur-md',
          big ? 'm-3 py-3 pr-3 pl-4 md:m-5 md:py-3.5 md:pr-3.5 md:pl-5' : 'm-2 px-2.5 py-1.5 md:m-3 md:py-2.5 md:pr-2.5 md:pl-4',
        )}
      >
        <span className="flex min-w-0 flex-col">
          <span
            className={cn(
              'truncate leading-tight font-semibold text-heading',
              big ? 'text-xl md:text-[26px] md:tracking-[-0.02em]' : 'text-[12px] md:text-lg',
            )}
          >
            {tile.title}
          </span>
          <span className={cn('mt-0.5 text-xs text-muted-foreground md:text-[13px]', !big && 'max-md:hidden')}>
            {big && tile.text ? <span className="max-md:hidden">{tile.text} · </span> : null}
            {count} {pluralUk(count, ['товар', 'товари', 'товарів'])}
          </span>
        </span>
        <span
          aria-hidden
          className={cn(
            'shrink-0 items-center justify-center rounded-full bg-heading text-background transition-transform group-hover:translate-x-0.5',
            big ? 'flex size-10 md:size-11' : 'hidden size-8 md:flex',
          )}
        >
          <ArrowRight className="size-4" />
        </span>
      </span>
    </Link>
  )
}
