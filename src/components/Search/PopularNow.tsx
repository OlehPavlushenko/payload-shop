// «Популярне зараз»: a slider of best sellers (category `hit-products`, 6 products) with «Дивитися всі», as the
// theme shows under an empty search and on the 404 page. Server component; renders the ProductList block
// (slider layout) so it looks exactly like the home page lists. Uses the Payload Local API.
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import React from 'react'

import { ProductListBlock } from '@/blocks/ProductList/Component'

// The category slug of best sellers (same as BESTSELLER_CATEGORY in components/ProductCard, a client module).
const BESTSELLER_CATEGORY = 'hit-products'

export async function PopularNow({ heading = 'Популярне зараз' }: { heading?: string }) {
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'categories',
    overrideAccess: true,
    where: { slug: { equals: BESTSELLER_CATEGORY } },
    limit: 1,
    depth: 0,
    select: { slug: true, title: true },
  })
  const category = docs[0]
  if (!category) return null
  return (
    <div data-section="popular-now" className="py-12 md:py-16">
      <ProductListBlock
        blockType="productList"
        category={category as never}
        heading={heading}
        layout="slider"
        limit={6}
        linkLabel="Дивитися всі"
      />
    </div>
  )
}
