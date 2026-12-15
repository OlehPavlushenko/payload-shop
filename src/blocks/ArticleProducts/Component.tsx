// «Товари» inside an article (blocks/ArticleProducts): reads the chosen products (published only, card fields) and
// shows one as a wide row — photo, title, price, «У кошик» — or 2–4 as product cards in a row (3–4: a sideways
// row on phones). The article's text rules are kept out of the cards.
// Async server component used by the Lexical converters of components/blog/ArticleContent; cards from
// components/ProductCard, the row's buy button from components/blog/ArticleBuyButton.
import configPromise from '@payload-config'
import Link from 'next/link'
import { getPayload } from 'payload'
import React from 'react'

import { ArticleBuyButton } from '@/components/blog/ArticleBuyButton'
import { ProductCard } from '@/themes/active/ProductCard'
import { type ProductCardData } from '@/components/ProductCard'
import { PriceTag } from '@/components/product/PriceTag'
import { cardPopulate, cardSelect, trimCard } from '@/components/SearchPanel/query'
import type { Media } from '@/payload-types'
import { plainText } from '@/components/Accent'
import { sizedImage } from '@/utilities/sizedImage'

type Props = { heading?: string | null; products?: (number | { id: number })[] | null }

// The article's text rules (underlined links, list bullets and indents, line spacing) must not reach the cards
const RESET =
  'not-prose my-8 leading-normal [&_a]:no-underline! [&_ul]:list-none! [&_ul]:pl-0! [&_li]:m-0! [&_li::marker]:content-none [&_h3]:mt-0! [&_h3]:text-[15px]! [&_h3]:leading-5! [&_p]:mt-0!'

export async function ArticleProductsBlock({ heading, products }: Props) {
  const ids = (products ?? [])
    .map((p) => (typeof p === 'object' ? p.id : p))
    .filter(Boolean)
    .slice(0, 4)
  if (!ids.length) return null
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'products',
    where: { and: [{ id: { in: ids } }, { _status: { equals: 'published' } }] },
    pagination: false,
    depth: 1,
    overrideAccess: false,
    select: cardSelect,
    populate: cardPopulate,
  })
  const list = ids
    .map((id) => docs.find((d) => d.id === id))
    .filter(Boolean)
    .map((d) => trimCard(d!)) as ProductCardData[]
  if (!list.length) return null

  if (list.length === 1) {
    const p = list[0]
    const img = p.gallery?.[0]?.image as Media | undefined
    return (
      <aside
        aria-label={plainText(heading) || 'Товар зі статті'}
        className={`${RESET} rounded-[calc(var(--radius)*1.4)] border bg-card p-4 sm:p-5`}
      >
        {heading && (
          <p className="mb-3 text-sm font-semibold tracking-[0.06em] text-muted-foreground uppercase">
            {plainText(heading)}
          </p>
        )}
        <div className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-4 sm:grid-cols-[112px_minmax(0,1fr)_auto]">
          <Link
            className="relative block aspect-square overflow-hidden rounded-(--radius) bg-muted"
            href={`/products/${p.slug}`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {img?.url && (
              <img
                alt={img.alt || p.title}
                className="absolute inset-0 size-full object-cover"
                loading="lazy"
                src={sizedImage(img.url, 384)}
              />
            )}
          </Link>
          <div className="grid gap-1">
            <Link
              className="font-semibold leading-snug text-heading no-underline! hover:text-primary"
              href={`/products/${p.slug}`}
            >
              {p.title}
            </Link>
            <PriceTag
              compareAt={p.enableVariants ? null : p.compareAtPriceInUAH}
              prefix={p.enableVariants ? 'від' : undefined}
              price={p.priceInUAH}
            />
          </div>
          <div className="col-span-2 sm:col-span-1">
            <ArticleBuyButton
              product={{
                id: p.id,
                slug: p.slug ?? '',
                title: p.title,
                image: img?.url ?? null,
                price: p.priceInUAH ?? 0,
                variants: !!p.enableVariants,
              }}
            />
          </div>
        </div>
      </aside>
    )
  }

  return (
    <aside aria-label={plainText(heading) || 'Товари зі статті'} className={RESET}>
      {heading && (
        <p className="mb-3 text-sm font-semibold tracking-[0.06em] text-muted-foreground uppercase">
          {plainText(heading)}
        </p>
      )}
      {/* Two side by side; three or four: a sideways row on phones (native scroll), a grid from 640px */}
      <ul
        className={
          list.length === 2
            ? 'grid grid-cols-2 gap-4'
            : 'flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible'
        }
      >
        {list.map((p) => (
          <li
            className={list.length === 2 ? undefined : 'w-[62%] shrink-0 snap-start sm:w-auto'}
            key={p.id}
          >
            <ProductCard product={p} sizes="(min-width: 768px) 220px, 45vw" />
          </li>
        ))}
      </ul>
    </aside>
  )
}
