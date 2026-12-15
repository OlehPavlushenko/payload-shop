// GET /next/for-you?v=12,7,3&w=5&s=9: the «Для вас» row (blocks/ForYou) for one browser — v = viewed products (newest
// first, localStorage recently-viewed), w = saved (wishlist), s = in the cart (left out). Returns up to 8 in-stock
// product cards (lib/recommendations.server forYouIDs), or none when there is no history. Not cached: it is per buyer.
// Uses the Payload Local API and components/SearchPanel/query (card fields).
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import type { NextRequest } from 'next/server'

import { cardPopulate, cardSelect, trimCard } from '@/components/SearchPanel/query'
import { forYouIDs } from '@/lib/recommendations.server'

const SHOW = 8
const ids = (v: string | null, max = 12) =>
  [
    ...new Set(
      (v ?? '')
        .split(',')
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0),
    ),
  ].slice(0, max)

export async function GET(req: NextRequest): Promise<Response> {
  const q = req.nextUrl.searchParams
  const viewed = ids(q.get('v'))
  const saved = ids(q.get('w'))
  const headers = { 'Cache-Control': 'private, no-store' }
  if (!viewed.length && !saved.length) return Response.json({ products: [] }, { headers })

  const order = await forYouIDs(viewed, saved, ids(q.get('s'), 50), SHOW)
  if (!order.length) return Response.json({ products: [] }, { headers })
  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'products',
    where: { and: [{ id: { in: order } }, { _status: { equals: 'published' } }] },
    pagination: false,
    depth: 1,
    overrideAccess: false,
    select: { ...cardSelect, compareAtPriceInUAH: true },
    populate: cardPopulate,
  })
  const byId = new Map(docs.map((d) => [d.id, d]))
  const products = order
    .map((id) => byId.get(id))
    .filter(
      (p): p is NonNullable<typeof p> => !!p && (!!p.enableVariants || (p.inventory ?? 0) > 0),
    )
    .slice(0, SHOW)
    .map(trimCard)
  return Response.json({ products }, { headers })
}
