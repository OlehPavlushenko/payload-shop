// «Для вас» block (server part): renders the shop's new in-stock products (8; marked «Новинка» first, gift packaging
// left out) as the row everyone sees first; the
// browser part ./ForYouRow swaps them, in the same place, for products picked by the buyer's own history when there
// is one (/next/for-you). Uses the Payload Local API and components/SearchPanel/query (card fields).
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import React from 'react'

import { type ProductCardData } from '@/components/ProductCard'
import { cardPopulate, cardSelect, trimCard } from '@/components/SearchPanel/query'
import { packagingIDs } from '@/lib/recommendations.server'
import type { ForYouBlock as Props } from '@/payload-types'

import { ForYouRow } from '../lazy'

const SHOW = 8

export const ForYouBlock: React.FC<Props> = async ({
  eyebrow,
  heading,
  newEyebrow,
  newHeading,
}) => {
  const payload = await getPayload({ config: configPromise })
  // Gift packaging is a product too, and usually the newest one: never a «новинка» to show
  const packaging = await packagingIDs(payload)
  const { docs } = await payload.find({
    collection: 'products',
    where: {
      and: [
        { _status: { equals: 'published' } },
        ...(packaging.length ? [{ id: { not_in: packaging } }] : []),
      ],
    },
    sort: '-createdAt',
    limit: SHOW + 20,
    depth: 1,
    overrideAccess: false,
    select: { ...cardSelect, compareAtPriceInUAH: true },
    populate: cardPopulate,
  })
  // Marked «Новинка» first, then the newest
  const fresh = docs
    .filter((p) => p.enableVariants || (p.inventory ?? 0) > 0)
    .sort((a, b) => Number(!!b.isNew) - Number(!!a.isNew))
    .slice(0, SHOW)
    .map(trimCard)
  if (!fresh.length) return null
  return (
    <section>
      <div className="container">
        <ForYouRow
          fallback={fresh as ProductCardData[]}
          personal={{
            eyebrow: eyebrow || 'За вашими переглядами',
            heading: heading || 'Підібрали *для вас*',
          }}
          start={{ eyebrow: newEyebrow || 'Щойно в магазині', heading: newHeading || '*Новинки*' }}
        />
      </div>
    </section>
  )
}
