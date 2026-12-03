// Product recommendations (server): what the storefront offers next to a product, in the cart and on the checkout.
// - Co-purchases: from real orders (not cancelled / refunded, the last year), how often each two products were in
//   one order (orders.lines). Cached (tag `recommendations`, dropped when an order is placed or changes —
//   collections/Orders — and every hour anyway).
// - «Часто купують разом» on a product page (boughtTogetherIDs): the product's own «Купують разом» picks first
//   (the manager's choice wins), then the co-purchases (most frequent first), then «Схожі товари», then the same
//   categories.
// - The cart's «Вам також сподобається» list (upsellIDs): the CheckoutSettings global «Рекомендації → Кошик», in its
//   order; empty — the bestsellers (category hit-products, by reviews).
// - «Додати до замовлення» on the checkout (checkoutAddons): 2–3 inexpensive in-stock products without variants that
//   aren't in the cart — co-purchases of the cart's products, then the cart list, then the bestsellers; up to the
//   global's price limit (more expensive ones only when nothing cheaper is left).
// Payload Local API, next/cache. Pure counting in pairsFromOrders (testable without a database).
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload, type Payload } from 'payload'

import type { OrderLine } from '@/lib/checkout/placeOrder.server'
import type { Media, Product } from '@/payload-types'

export const RECOMMENDATIONS_TAG = 'recommendations'

type CoPurchases = Record<number, [number, number][]>

/** For every product: the other products that were in the same orders, with how many orders, most frequent first. */
export function pairsFromOrders(orders: { lines?: unknown }[], top = 12): CoPurchases {
  const pairs = new Map<number, Map<number, number>>()
  for (const o of orders) {
    const ids = [...new Set(((o.lines ?? []) as OrderLine[]).map((l) => Number(l.product)).filter(Boolean))]
    for (const a of ids)
      for (const b of ids) {
        if (a === b) continue
        const m = pairs.get(a) ?? new Map<number, number>()
        m.set(b, (m.get(b) ?? 0) + 1)
        pairs.set(a, m)
      }
  }
  const out: CoPurchases = {}
  for (const [id, m] of pairs) out[id] = [...m.entries()].sort((x, y) => y[1] - x[1]).slice(0, top)
  return out
}

export const getCoPurchases = unstable_cache(
  async (): Promise<CoPurchases> => {
    const payload = await getPayload({ config: configPromise })
    const since = new Date(Date.now() - 365 * 86400_000).toISOString()
    const { docs } = await payload.find({
      collection: 'orders',
      where: { and: [{ createdAt: { greater_than_equal: since } }, { status: { not_in: ['cancelled', 'refunded'] } }] },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { lines: true },
    })
    return pairsFromOrders(docs)
  },
  ['co-purchases'],
  { tags: [RECOMMENDATIONS_TAG], revalidate: 3600 },
)

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))

async function hitIDs(payload: Payload): Promise<number[]> {
  const cat = await payload.find({ collection: 'categories', where: { slug: { equals: 'hit-products' } }, limit: 1, depth: 0, select: { slug: true } })
  if (!cat.docs[0]) return []
  const { docs } = await payload.find({
    collection: 'products',
    where: { and: [{ categories: { in: [cat.docs[0].id] } }, { _status: { equals: 'published' } }] },
    sort: '-ratingCount',
    limit: 20,
    depth: 0,
    select: { title: true },
  })
  return docs.map((d) => d.id)
}

/** The ids for «Часто купують разом» of a product, best first (not the product itself). */
export async function boughtTogetherIDs(product: Pick<Product, 'id' | 'boughtTogether' | 'relatedProducts' | 'categories'>, limit = 8): Promise<number[]> {
  const out: number[] = []
  const add = (ids: number[]) => {
    for (const id of ids) if (id && id !== product.id && !out.includes(id) && out.length < limit) out.push(id)
  }
  add((product.boughtTogether ?? []).map(idOf))
  const co = (await getCoPurchases())[product.id] ?? []
  add(co.map(([id]) => id))
  add((product.relatedProducts ?? []).map(idOf))
  if (out.length < limit) {
    const cats = (product.categories ?? []).map(idOf).filter(Boolean)
    if (cats.length) {
      const payload = await getPayload({ config: configPromise })
      const { docs } = await payload.find({
        collection: 'products',
        where: { and: [{ id: { not_equals: product.id } }, { categories: { in: cats } }, { _status: { equals: 'published' } }] },
        limit: 12,
        depth: 0,
        select: { title: true },
      })
      add(docs.map((d) => d.id))
    }
  }
  return out
}

type Settings = { cartUpsell?: unknown[] | null; checkoutAddons?: boolean | null; addonMaxPrice?: number | null }

async function settings(payload: Payload): Promise<Settings> {
  const s = await payload.findGlobal({ slug: 'checkout-settings', depth: 0 })
  return ((s as { recommendations?: Settings }).recommendations ?? {}) as Settings
}

/** The cart carousel's products, in order: the global's list, else the bestsellers. */
export async function upsellIDs(): Promise<number[]> {
  const payload = await getPayload({ config: configPromise })
  const list = ((await settings(payload)).cartUpsell ?? []).map(idOf).filter(Boolean)
  return list.length ? list : (await hitIDs(payload)).slice(0, 8)
}

export type Addon = { id: number; slug: string; title: string; image: string | null; price: number; compareAt: number | null }

/** «Додати до замовлення» for the products in the cart: 2–3 inexpensive simple in-stock products not in it. */
export async function checkoutAddons(inCart: number[], count = 3): Promise<{ enabled: boolean; items: Addon[] }> {
  const payload = await getPayload({ config: configPromise })
  const s = await settings(payload)
  if (s.checkoutAddons === false) return { enabled: false, items: [] }

  // Candidates, best first: what was bought with the cart's products (summed), the cart list, the bestsellers
  const co = await getCoPurchases()
  const score = new Map<number, number>()
  for (const id of inCart) for (const [other, n] of co[id] ?? []) score.set(other, (score.get(other) ?? 0) + n)
  const order: number[] = []
  const add = (ids: number[]) => ids.forEach((id) => id && !inCart.includes(id) && !order.includes(id) && order.push(id))
  add([...score.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id))
  add(((s.cartUpsell ?? []) as unknown[]).map(idOf))
  add(await hitIDs(payload))
  if (!order.length) return { enabled: true, items: [] }

  const { docs } = await payload.find({
    collection: 'products',
    where: { and: [{ id: { in: order.slice(0, 40) } }, { _status: { equals: 'published' } }] },
    limit: 40,
    depth: 1,
    select: { title: true, slug: true, gallery: true, priceInUAH: true, compareAtPriceInUAH: true, enableVariants: true, inventory: true },
  })
  const byId = new Map(docs.map((d) => [d.id, d as Product]))
  const ok = order
    .map((id) => byId.get(id))
    .filter((p): p is Product => !!p && !p.enableVariants && (p.inventory ?? 0) > 0 && typeof p.priceInUAH === 'number')
  const max = (s.addonMaxPrice ?? 700) * 100 // prices are stored in kopecks
  const cheap = max > 0 ? ok.filter((p) => (p.priceInUAH ?? 0) <= max) : ok
  const pick = [...cheap, ...ok.filter((p) => !cheap.includes(p))].slice(0, count)

  return {
    enabled: true,
    items: pick.map((p) => {
      const img = p.gallery?.find((g) => !(g as { video?: unknown }).video && typeof g.image === 'object' && (g.image as Media)?.url)?.image as Media | undefined
      return {
        id: p.id,
        slug: p.slug ?? '',
        title: p.title,
        image: img?.url ?? null,
        price: p.priceInUAH ?? 0,
        compareAt: p.compareAtPriceInUAH && p.compareAtPriceInUAH > (p.priceInUAH ?? 0) ? p.compareAtPriceInUAH : null,
      }
    }),
  }
}
