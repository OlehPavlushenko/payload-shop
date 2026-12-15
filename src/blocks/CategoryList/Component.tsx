// Category list block («Популярні категорії»): a slider of category cards (4:5 photo with the name over a
// soft gradient, 4 per view on desktop, 1.6 on phones). The photo is the item's own, else the first photo of
// the category's first published product. Uses the Payload Local API, components/Media and ../shared.
import configPromise from '@payload-config'
import { ArrowRight } from 'lucide-react'
import Link from 'next/link'
import { getPayload } from 'payload'
import React from 'react'

import { Media } from '@/components/Media'
import type { Category, CategoryListBlock as Props, Media as MediaDoc } from '@/payload-types'

import { categoryHref } from '../shared/SectionHeading'
import { SliderSection } from '../shared/SliderSection'

const asMedia = (m: unknown): MediaDoc | null =>
  m && typeof m === 'object' && (m as MediaDoc).url ? (m as MediaDoc) : null

export const CategoryListBlock: React.FC<Props> = async ({
  heading,
  linkLabel,
  linkUrl,
  items,
}) => {
  const cards = (items ?? []).filter((i) => i.category && typeof i.category === 'object')
  if (!cards.length) return null
  const payload = await getPayload({ config: configPromise })

  const images = await Promise.all(
    cards.map(async (item) => {
      const own = asMedia(item.image)
      if (own) return own
      const { docs } = await payload.find({
        collection: 'products',
        depth: 1,
        limit: 1,
        overrideAccess: false,
        pagination: false,
        where: {
          and: [
            { categories: { in: [(item.category as Category).id] } },
            { _status: { equals: 'published' } },
          ],
        },
        select: { gallery: true },
      })
      return asMedia(docs[0]?.gallery?.[0]?.image)
    }),
  )

  return (
    <section className="container">
      <SliderSection
        heading={heading}
        href={linkUrl || '/shop'}
        itemClassName="basis-[62%] sm:basis-1/3 lg:basis-1/4"
        label={heading || 'Категорії'}
        linkLabel={linkLabel}
      >
        {cards.map((item, i) => {
          const category = item.category as Category
          return (
            <Link
              className="group relative flex aspect-4/5 flex-col justify-end overflow-hidden rounded-(--radius) bg-secondary"
              href={categoryHref(category)}
              key={item.id ?? category.id}
            >
              {images[i] && (
                <Media
                  fill
                  imgClassName="object-cover transition duration-700 group-hover:scale-[1.04]"
                  resource={images[i]!}
                  size="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 62vw"
                />
              )}
              <span className="relative m-2.5 flex items-center justify-between gap-2 rounded-[calc(var(--radius)-2px)] bg-card/95 py-2 pr-2 pl-3.5 shadow-sm backdrop-blur md:m-3 md:py-2.5 md:pl-4">
                <span className="min-w-0 truncate text-[15px] font-semibold text-heading md:text-base">
                  {category.title}
                </span>
                <span
                  aria-hidden
                  className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition-colors group-hover:bg-primary-hover md:size-9"
                >
                  <ArrowRight className="size-4" />
                </span>
              </span>
            </Link>
          )
        })}
      </SliderSection>
    </section>
  )
}
