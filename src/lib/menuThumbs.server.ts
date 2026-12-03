// Pictures for the mega menu: for each dropdown link to a category (/catalog/<slug>) or a brand (/brands/<slug>), the
// category's own image (a brand's logo — shown whole, not cropped), or else the first product photo of that
// category (its manual order first). Keyed by the link's path. Cached with the Header global's tag (and 10 minutes),
// so the menu costs nothing per page. Server only; Payload Local API, next/cache.
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import type { Media } from '@/payload-types'

export type MenuThumb = { src: string; contain: boolean }

const urlOf = (m: unknown) => (m && typeof m === 'object' ? ((m as Media).url ?? null) : null)

export const menuThumbs = unstable_cache(
  async (): Promise<Record<string, MenuThumb>> => {
    const payload = await getPayload({ config: configPromise })
    const { docs: cats } = await payload.find({
      collection: 'categories',
      pagination: false,
      depth: 1,
      overrideAccess: true,
      select: { slug: true, kind: true, image: true, productOrder: true },
    })
    const out: Record<string, MenuThumb> = {}
    for (const c of cats) {
      if (!c.slug) continue
      const brand = c.kind === 'brand'
      const path = brand ? `/brands/${c.slug}` : `/catalog/${c.slug}`
      const own = urlOf(c.image)
      if (own) {
        out[path] = { src: own, contain: brand }
        continue
      }
      // No picture of its own: a product photo (the manual order's first, else any published product)
      const first = (c.productOrder ?? [])[0]
      const firstId = typeof first === 'object' ? first?.id : first
      const { docs } = await payload.find({
        collection: 'products',
        where: firstId
          ? { id: { equals: firstId } }
          : { and: [{ categories: { contains: c.id } }, { _status: { equals: 'published' } }] },
        limit: 1,
        depth: 1,
        overrideAccess: true,
        select: { gallery: true },
      })
      const photo = urlOf(docs[0]?.gallery?.[0]?.image)
      if (photo) out[path] = { src: photo, contain: false }
    }
    return out
  },
  ['menu-thumbs'],
  { tags: ['global_header', 'menu-thumbs'], revalidate: 600 },
)
