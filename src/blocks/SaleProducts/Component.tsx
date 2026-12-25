// «Товари зі знижкою» block: a grid of every discounted product in stock, the biggest discount first. Which products
// count is the catalogue's own rule (lib/catalog/scope keptScope: an old price or an automatic promo badge), so the
// page and the «Зі знижкою» filter always agree. No discounts now: one line and a button to the catalogue instead of
// an empty page. Uses the Payload Local API, ProductCard and ../shared/SectionHeading.
import configPromise from '@payload-config'
import Link from 'next/link'
import { getPayload } from 'payload'
import React from 'react'

import { cardPopulate, cardSelect, trimCard } from '@/components/SearchPanel/query'
import type { ProductCardData } from '@/components/ProductCard'
import { Button } from '@/components/ui/button'
import { keptScope } from '@/lib/catalog/scope.server'
import type { SaleProductsBlock as Props } from '@/payload-types'
import { ProductCard } from '@/themes/active/ProductCard'

import { SectionHeading } from '../shared/SectionHeading'

/** More than a page needs; a shop with a bigger sale has the catalogue's filter for the rest. */
const LIMIT = 48

const cut = (p: { priceInUAH?: number | null; compareAtPriceInUAH?: number | null }) =>
  p.compareAtPriceInUAH ? 1 - (p.priceInUAH ?? 0) / p.compareAtPriceInUAH : 0

export const SaleProductsBlock: React.FC<Props> = async ({ eyebrow, heading, emptyText }) => {
  const payload = await getPayload({ config: configPromise })
  // undefined = the whole catalogue (null would be «a category that doesn't exist»)
  const { products, onSale } = await keptScope(payload, undefined)
  const ids = products.filter((p) => p.available && onSale.has(p.id)).map((p) => p.id)
  const { docs } = ids.length
    ? await payload.find({
        collection: 'products',
        where: { and: [{ id: { in: ids } }, { _status: { equals: 'published' } }] },
        sort: '-createdAt',
        limit: LIMIT,
        pagination: false,
        depth: 1,
        overrideAccess: false,
        select: { ...cardSelect, compareAtPriceInUAH: true },
        populate: cardPopulate,
      })
    : { docs: [] }
  const cards = docs.sort((a, b) => cut(b) - cut(a)).map(trimCard) as ProductCardData[]
  return (
    <section className="container">
      <SectionHeading
        eyebrow={eyebrow || 'Зараз дешевше'}
        heading={heading || 'Товари *зі знижкою*'}
      />
      {cards.length ? (
        <ul className="grid grid-cols-2 gap-x-3 gap-y-8 md:gap-x-4 lg:grid-cols-4">
          {cards.map((p) => (
            <li key={p.id}>
              <ProductCard product={p} sizes="(min-width: 1024px) 25vw, 50vw" />
            </li>
          ))}
        </ul>
      ) : (
        <div className="grid justify-items-start gap-5">
          <p className="text-lg text-muted-foreground">
            {emptyText || 'Зараз знижок немає. Загляньте пізніше або подивіться весь каталог.'}
          </p>
          <Button asChild className="h-12 px-8 text-base">
            <Link href="/shop">До каталогу</Link>
          </Button>
        </div>
      )}
    </section>
  )
}
