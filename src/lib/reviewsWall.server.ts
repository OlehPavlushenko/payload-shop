// The shop's reviews for the home page's «Відгуки покупців» (blocks/ReviewsWall, source «Відгуки з магазину»):
// the average and count of all approved reviews, and the best recent ones — 4–5 stars with text, those with a
// buyer's photo first — each with its product (title, link, first photo). Cached (tag REVIEWS_WALL_TAG, an hour);
// the Reviews hooks drop the cache when a review changes. Uses the Payload Local API and next/cache.
import { featureOn } from '@/lib/features'
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import type { Media, Product } from '@/payload-types'

export const REVIEWS_WALL_TAG = 'reviews-wall'

export type WallReview = {
  id: number
  name: string
  rating: number
  text: string
  verified: boolean
  photo: { url: string; alt: string } | null
  product: { title: string; slug: string; image: Media | null } | null
}

/** dist: how many reviews gave 5, 4, 3, 2, 1 stars; verified: how many are verified purchases. */
export type ShopReviews = {
  avg: number
  count: number
  dist: number[]
  verified: number
  items: WallReview[]
}

const cachedShopReviews = unstable_cache(
  async (limit: number): Promise<ShopReviews> => {
    const payload = await getPayload({ config: configPromise })
    const approved = { status: { equals: 'approved' } }
    const [all, best] = await Promise.all([
      payload.find({
        collection: 'reviews',
        where: approved,
        pagination: false,
        depth: 0,
        overrideAccess: true,
        select: { rating: true, verified: true },
      }),
      payload.find({
        collection: 'reviews',
        where: { and: [approved, { rating: { greater_than_equal: 4 } }] },
        sort: '-createdAt',
        limit: 60,
        depth: 1,
        overrideAccess: true,
        select: {
          name: true,
          rating: true,
          text: true,
          verified: true,
          photos: true,
          product: true,
        },
      }),
    ])
    const count = all.docs.length
    const avg = count ? all.docs.reduce((s, r) => s + (r.rating ?? 0), 0) / count : 0
    const dist = [5, 4, 3, 2, 1].map(
      (n) => all.docs.filter((r) => Math.round(r.rating ?? 0) === n).length,
    )
    const verified = all.docs.filter((r) => r.verified).length

    const photoOf = (r: (typeof best.docs)[number]) => {
      const ph = r.photos?.[0]?.photo
      return ph && typeof ph === 'object' && ph.url
        ? { url: ph.url, alt: ph.alt || `Фото від ${r.name}` }
        : null
    }
    // Buyers' photos first, then the longer texts (they read as real stories); a product at most twice
    const ranked = best.docs
      .filter((r) => (r.text ?? '').trim().length >= 30)
      .sort(
        (a, b) =>
          Number(!!photoOf(b)) - Number(!!photoOf(a)) ||
          (b.text?.length ?? 0) - (a.text?.length ?? 0),
      )
    const perProduct = new Map<number, number>()
    // The same words twice read as fake (demo data repeats texts): each text once
    const seenText = new Set<string>()
    const picked = ranked
      .filter((r) => {
        const key = (r.text ?? '').trim().toLowerCase()
        if (seenText.has(key)) return false
        seenText.add(key)
        return true
      })
      .filter((r) => {
        const id = typeof r.product === 'object' ? r.product?.id : r.product
        if (!id) return false
        const n = perProduct.get(id) ?? 0
        perProduct.set(id, n + 1)
        return n < 2
      })
      .slice(0, limit)

    // The products' first photos (the reviews' depth stops at the product)
    const ids = [
      ...new Set(
        picked
          .map((r) => (typeof r.product === 'object' ? r.product?.id : r.product))
          .filter(Boolean),
      ),
    ] as number[]
    const products = ids.length
      ? (
          await payload.find({
            collection: 'products',
            where: { id: { in: ids } },
            pagination: false,
            depth: 1,
            overrideAccess: true,
            select: { title: true, slug: true, gallery: true },
          })
        ).docs
      : []
    const byId = new Map(
      products.map((p) => [p.id, p as Pick<Product, 'id' | 'title' | 'slug' | 'gallery'>]),
    )

    const items: WallReview[] = picked.map((r) => {
      const pid = typeof r.product === 'object' ? r.product?.id : r.product
      const p = pid ? byId.get(pid) : undefined
      const img = p?.gallery?.find((g) => g.image && typeof g.image === 'object')?.image
      return {
        id: r.id,
        name: r.name,
        rating: r.rating ?? 5,
        text: r.text,
        verified: !!r.verified,
        photo: photoOf(r),
        product: p
          ? {
              title: p.title,
              slug: p.slug ?? '',
              image: img && typeof img === 'object' ? (img as Media) : null,
            }
          : null,
      }
    })
    return { avg, count, dist, verified, items }
  },
  ['shop-reviews-wall'],
  { tags: [REVIEWS_WALL_TAG], revalidate: 3600 },
)

const NO_REVIEWS: ShopReviews = { avg: 0, count: 0, dist: [0, 0, 0, 0, 0], verified: 0, items: [] }
/** The shop's approved reviews (cached); none while the app «Відгуки» is off. */
export const getShopReviews = (limit: number): Promise<ShopReviews> =>
  featureOn('reviews') ? cachedShopReviews(limit) : Promise.resolve(NO_REVIEWS)
