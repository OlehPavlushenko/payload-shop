// Brand logos by brand slug (the brand category's «Зображення», filled from the theme's «Бренди» blocks by
// scripts/lib/brand-logos): for the filters' brand tiles. Server only; Payload Local API, cached per request.
import type { Payload } from 'payload'
import { cache } from 'react'

import type { Media } from '@/payload-types'

export const brandLogos = cache(async (payload: Payload): Promise<Map<string, string>> => {
  const { docs } = await payload.find({
    collection: 'categories',
    where: { kind: { equals: 'brand' } },
    pagination: false,
    depth: 1,
    overrideAccess: false,
    select: { slug: true, image: true },
  })
  const out = new Map<string, string>()
  for (const d of docs) {
    const url = d.image && typeof d.image === 'object' ? (d.image as Media).url : null
    if (d.slug && url) out.set(d.slug, url)
  }
  return out
})
