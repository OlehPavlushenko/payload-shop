// The names of the shop's variant types by id («Колір коробки», «Розмір»), for the product cards: a card's colours come
// with the type's id only, and a colour of ONE part of the product needs its name beside the dots. Kept for 10 minutes
// (the names hardly ever change). Used by app/(app)/layout → providers/ShopSettings. Uses the Payload Local API.
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

export const getVariantTypeLabels = unstable_cache(
  async (): Promise<Record<string, string>> => {
    const payload = await getPayload({ config: configPromise })
    const { docs } = await payload.find({
      collection: 'variantTypes',
      depth: 0,
      limit: 100,
      pagination: false,
      overrideAccess: true,
      select: { label: true },
    })
    return Object.fromEntries(docs.map((d) => [String(d.id), d.label]))
  },
  ['variant-type-labels'],
  { revalidate: 600 },
)
