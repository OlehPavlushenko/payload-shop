// Hooks of «Відгуки» (collections/Reviews): after a change or a delete, the product's ratingAvg / ratingCount are
// recounted from its approved reviews (recountRating; the old product's too when the review moved), the review's
// photos are public exactly while it is published, the home page's cached «Відгуки покупців» is dropped, and an
// approved review with a photo from a «Відгук після отримання» link gets the buyer's thank-you code (once).
// Uses lib/revalidate, lib/reviewsWall.server, lib/reviewAsk.server, Payload's Local API.
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, Payload } from 'payload'

import { revalidateTag } from '@/lib/revalidate'
import { rewardPhotoReview } from '@/lib/reviewAsk.server'
import { REVIEWS_WALL_TAG } from '@/lib/reviewsWall.server'

export async function recountRating(payload: Payload, productId: number) {
  const { docs } = await payload.find({
    collection: 'reviews',
    where: { and: [{ product: { equals: productId } }, { status: { equals: 'approved' } }] },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { rating: true },
  })
  const count = docs.length
  const avg = count
    ? Math.round((docs.reduce((s, r) => s + (r.rating ?? 0), 0) / count) * 10) / 10
    : 0
  // Straight to the products row: a full update re-saved the product's relations and a version each time, and
  // under the review hooks that left duplicate category relations behind. Two numbers need none of that.
  await payload.db.updateOne({
    collection: 'products',
    id: productId,
    data: { ratingAvg: avg, ratingCount: count },
  })
}

const productOf = (doc: { product?: unknown }) =>
  typeof doc.product === 'object' && doc.product
    ? (doc.product as { id: number }).id
    : (doc.product as number)

// The review's photos are visible exactly when the review is published (ReviewPhotos «public»)
async function syncPhotos(
  payload: Payload,
  doc: { status?: string | null; photos?: { photo?: unknown }[] | null },
) {
  const ids = (doc.photos ?? [])
    .map((p) =>
      typeof p.photo === 'object' && p.photo ? (p.photo as { id: number }).id : (p.photo as number),
    )
    .filter(Boolean)
  if (!ids.length) return
  await payload.update({
    collection: 'review-photos',
    where: { id: { in: ids } },
    data: { public: doc.status === 'approved' },
    overrideAccess: true,
  })
}

// The home page's «Відгуки покупців» reads a cached list: drop it (not from scripts, which run outside Next)
function refreshWall(context: Record<string, unknown>) {
  if (context.disableRevalidate) return
  try {
    revalidateTag(REVIEWS_WALL_TAG, { expire: 0 })
  } catch {
    /* outside a Next request (a script): nothing cached to drop */
  }
}

export const reviewAfterChange: CollectionAfterChangeHook = async ({
  doc,
  previousDoc,
  req,
  context,
}) => {
  refreshWall(context)
  // Approved with a photo, from a «Відгук після отримання» link: the buyer gets the thank-you code (once)
  if (doc.status === 'approved' && previousDoc?.status !== 'approved' && !context.rewardSkip)
    void rewardPhotoReview(req.payload, doc.id)
  await syncPhotos(req.payload, doc)
  const now = productOf(doc)
  const before = previousDoc ? productOf(previousDoc) : null
  await recountRating(req.payload, now)
  if (before && before !== now) await recountRating(req.payload, before)
  return doc
}
export const reviewAfterDelete: CollectionAfterDeleteHook = async ({ doc, req, context }) => {
  refreshWall(context)
  await recountRating(req.payload, productOf(doc))
  return doc
}
