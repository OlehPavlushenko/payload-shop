// Product recommendations (server): what the storefront offers next to a product, in the cart and on the checkout.
// - Co-purchases: from real orders (not cancelled / refunded, the last year), how often each two products were in
//   one order (orders.lines; a year of orders read by lib/orders/periodOrders.server — plain SQL on SQLite). Cached
//   (tag `recommendations`, marked stale when an order is placed or changes — collections/Orders; the next visitor
//   still gets the old list while it is recounted — and every hour anyway).
// - «Часто купують разом» on a product page (boughtTogetherIDs): the product's own «Купують разом» picks first
//   (the manager's choice wins), then its categories' «Доповнюють» categories, then co-purchases that fit (a shared or
//   complementing category, or a strong habit), then «Схожі товари», then the same category.
// - The cart's «Вам також сподобається» list (upsellIDs): the CheckoutSettings global «Рекомендації → Кошик», in its
//   order; empty — the bestsellers (category hit-products, by reviews).
// - «Додати до замовлення» on the checkout (checkoutAddons): 2–3 inexpensive in-stock products without variants that
//   aren't in the cart — co-purchases of the cart's products, then the cart list, then the bestsellers; up to the
//   global's price limit (more expensive ones only when nothing cheaper is left).
// - «Для вас» (forYouIDs, blocks/ForYou): for what a buyer viewed and saved (browser history), each of those products'
//   «Часто купують разом» list, weighted by how recent the view was and by rank; the viewed products themselves and the
//   cart are left out; the bestsellers fill up a short list.
// Payload Local API, next/cache. Pure counting in pairsFromOrders (testable without a database).
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload, type Payload } from 'payload'

import type { OrderLine } from '@/lib/checkout/orderLines'
import { badgeFor, promoPrice } from '@/lib/discounts/promoBadges'
import { getPromoBadges } from '@/lib/discounts/promoBadges.server'
import { ordersSince } from '@/lib/orders/periodOrders.server'
import type { Media, Product } from '@/payload-types'

export const RECOMMENDATIONS_TAG = 'recommendations'

type CoPurchases = Record<number, [number, number][]>

/** For every product: the other products that were in the same orders, with how many orders, most frequent first. */
export function pairsFromOrders(orders: { lines?: unknown }[], top = 12): CoPurchases {
  const pairs = new Map<number, Map<number, number>>()
  for (const o of orders) {
    const ids = [
      ...new Set(((o.lines ?? []) as OrderLine[]).map((l) => Number(l.product)).filter(Boolean)),
    ]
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
    return pairsFromOrders(await ordersSince(payload, since, { counted: true }))
  },
  ['co-purchases'],
  { tags: [RECOMMENDATIONS_TAG], revalidate: 3600 },
)

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))

async function hitIDs(payload: Payload): Promise<number[]> {
  const cat = await payload.find({
    collection: 'categories',
    overrideAccess: true,
    where: { slug: { equals: 'hit-products' } },
    limit: 1,
    depth: 0,
    select: { slug: true },
  })
  if (!cat.docs[0]) return []
  const { docs } = await payload.find({
    collection: 'products',
    overrideAccess: true,
    where: {
      and: [{ categories: { in: [cat.docs[0].id] } }, { _status: { equals: 'published' } }],
    },
    sort: '-ratingCount',
    limit: 20,
    depth: 0,
    select: { title: true },
  })
  return docs.map((d) => d.id)
}

/** Co-bought this many times, a pair counts even across unrelated categories (a real habit, not chance). */
const STRONG_PAIR = 5

type CatInfo = { kind: string; complements: number[] }

async function categoryInfo(payload: Payload): Promise<Map<number, CatInfo>> {
  const { docs } = await payload.find({
    collection: 'categories',
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { kind: true, complements: true },
  })
  return new Map(
    docs.map((c) => [
      c.id,
      { kind: c.kind ?? 'category', complements: (c.complements ?? []).map(idOf).filter(Boolean) },
    ]),
  )
}

/**
 * The ids for «Часто купують разом» of a product, best first (not the product itself). A set must make sense — one odd
 * item makes buyers distrust the whole block (Baymard) — so: the product's own «Купують разом» picks; products of the
 * categories its categories list as «Доповнюють» (co-bought ones first, then by reviews); co-purchases that share a
 * category or a complement with it, or were bought together at least STRONG_PAIR times; «Схожі товари»; the same
 * category (sections and brands are too wide to count).
 */
export async function boughtTogetherIDs(
  product: Pick<Product, 'id' | 'boughtTogether' | 'relatedProducts' | 'categories'>,
  limit = 8,
): Promise<number[]> {
  const out: number[] = []
  const add = (ids: number[]) => {
    for (const id of ids)
      if (id && id !== product.id && !out.includes(id) && out.length < limit) out.push(id)
  }
  add((product.boughtTogether ?? []).map(idOf))
  if (out.length >= limit) return out

  const payload = await getPayload({ config: configPromise })
  const cats = await categoryInfo(payload)
  const all = (product.categories ?? []).map(idOf).filter(Boolean)
  const own = all.filter((id) => cats.get(id)?.kind === 'category')
  const comp = [...new Set(own.flatMap((id) => cats.get(id)?.complements ?? []))].filter(
    (id) => !own.includes(id),
  )
  const co = (await getCoPurchases())[product.id] ?? []
  const coCount = new Map(co)
  const published = { _status: { equals: 'published' } } as const

  if (comp.length) {
    const { docs } = await payload.find({
      collection: 'products',
      overrideAccess: true,
      where: { and: [{ id: { not_equals: product.id } }, { categories: { in: comp } }, published] },
      sort: '-ratingCount',
      limit: 12,
      depth: 0,
      select: { title: true },
    })
    add(docs.map((d) => d.id).sort((a, b) => (coCount.get(b) ?? 0) - (coCount.get(a) ?? 0)))
  }

  if (co.length && out.length < limit) {
    const { docs } = await payload.find({
      collection: 'products',
      overrideAccess: true,
      where: { and: [{ id: { in: co.map(([id]) => id) } }, published] },
      pagination: false,
      depth: 0,
      select: { categories: true },
    })
    const near = new Set([...own, ...comp])
    const fits = new Set(
      docs.filter((d) => (d.categories ?? []).map(idOf).some((c) => near.has(c))).map((d) => d.id),
    )
    add(co.filter(([id, n]) => fits.has(id) || n >= STRONG_PAIR).map(([id]) => id))
  }

  add((product.relatedProducts ?? []).map(idOf))
  const same = own.length ? own : all
  if (out.length < limit && same.length) {
    const { docs } = await payload.find({
      collection: 'products',
      overrideAccess: true,
      where: { and: [{ id: { not_equals: product.id } }, { categories: { in: same } }, published] },
      sort: '-ratingCount',
      limit: 12,
      depth: 0,
      select: { title: true },
    })
    add(docs.map((d) => d.id))
  }
  return out
}

type Settings = {
  cartUpsell?: unknown[] | null
  checkoutAddons?: boolean | null
  addonMaxPrice?: number | null
}

async function settings(payload: Payload): Promise<Settings> {
  const s = await payload.findGlobal({ slug: 'checkout-settings', overrideAccess: true, depth: 0 })
  return ((s as { recommendations?: Settings }).recommendations ?? {}) as Settings
}

/** The cart carousel's products, in order: the global's list, else the bestsellers. */
export async function upsellIDs(): Promise<number[]> {
  const payload = await getPayload({ config: configPromise })
  const list = ((await settings(payload)).cartUpsell ?? []).map(idOf).filter(Boolean)
  return list.length ? list : (await hitIDs(payload)).slice(0, 8)
}

export type Addon = {
  id: number
  slug: string
  title: string
  image: string | null
  price: number
  compareAt: number | null
}

/** «Додати до замовлення» for the products in the cart: 2–3 inexpensive simple in-stock products not in it. */
export async function checkoutAddons(
  inCart: number[],
  count = 3,
): Promise<{ enabled: boolean; items: Addon[] }> {
  const payload = await getPayload({ config: configPromise })
  const s = await settings(payload)
  if (s.checkoutAddons === false) return { enabled: false, items: [] }

  // Candidates, best first: what was bought with the cart's products (summed), the cart list, the bestsellers
  const co = await getCoPurchases()
  const score = new Map<number, number>()
  for (const id of inCart)
    for (const [other, n] of co[id] ?? []) score.set(other, (score.get(other) ?? 0) + n)
  const order: number[] = []
  const add = (ids: number[]) =>
    ids.forEach((id) => id && !inCart.includes(id) && !order.includes(id) && order.push(id))
  add([...score.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id))
  add(((s.cartUpsell ?? []) as unknown[]).map(idOf))
  add(await hitIDs(payload))
  if (!order.length) return { enabled: true, items: [] }

  const { docs } = await payload.find({
    collection: 'products',
    overrideAccess: true,
    where: { and: [{ id: { in: order.slice(0, 40) } }, { _status: { equals: 'published' } }] },
    limit: 40,
    depth: 1,
    select: {
      title: true,
      slug: true,
      gallery: true,
      priceInUAH: true,
      compareAtPriceInUAH: true,
      enableVariants: true,
      inventory: true,
      categories: true,
    },
    populate: { categories: { slug: true } },
  })
  const badges = await getPromoBadges()
  const byId = new Map(docs.map((d) => [d.id, d as Product]))
  const ok = order
    .map((id) => byId.get(id))
    .filter(
      (p): p is Product =>
        !!p && !p.enableVariants && (p.inventory ?? 0) > 0 && typeof p.priceInUAH === 'number',
    )
  const max = (s.addonMaxPrice ?? 700) * 100 // prices are stored in kopecks
  const cheap = max > 0 ? ok.filter((p) => (p.priceInUAH ?? 0) <= max) : ok
  const pick = [...cheap, ...ok.filter((p) => !cheap.includes(p))].slice(0, count)

  return {
    enabled: true,
    items: pick.map((p) => {
      const img = p.gallery?.find(
        (g) =>
          !(g as { video?: unknown }).video &&
          typeof g.image === 'object' &&
          (g.image as Media)?.url,
      )?.image as Media | undefined
      const price = p.priceInUAH ?? 0
      const old =
        p.compareAtPriceInUAH && p.compareAtPriceInUAH > price ? p.compareAtPriceInUAH : null
      // The price of the product's card and of the cart: with the automatic discount that is on now
      const promoted = promoPrice(
        badgeFor(badges, { id: p.id, categories: p.categories, onSale: !!old }),
        price,
      )
      return {
        id: p.id,
        slug: p.slug ?? '',
        title: p.title,
        image: img?.url ?? null,
        price: promoted ?? price,
        compareAt: promoted ? (old ?? price) : old,
      }
    }),
  }
}

/** «Для вас»: products for a buyer who viewed `viewed` (newest first) and saved `saved`; not those, not `skip` (the cart).
 *  Strong signals first — the manager's «Купують разом», real co-purchases, «Схожі товари» — then the narrowest
 *  categories the seeds are in (sub-categories, not whole sections like «Здоровʼя», which would bring toothpaste
 *  for a collagen viewer), then the bestsellers. Each seed weighs by how recent its view was. */
export async function forYouIDs(
  viewed: number[],
  saved: number[],
  skip: number[],
  limit = 8,
): Promise<number[]> {
  const payload = await getPayload({ config: configPromise })
  const seeds = [...new Set([...viewed.slice(0, 8), ...saved.slice(0, 6)])]
  if (!seeds.length) return []
  const [{ docs }, { docs: cats }, co] = await Promise.all([
    payload.find({
      collection: 'products',
      overrideAccess: true,
      where: { and: [{ id: { in: seeds } }, { _status: { equals: 'published' } }] },
      pagination: false,
      depth: 0,
      select: { boughtTogether: true, relatedProducts: true, categories: true },
    }),
    payload.find({
      collection: 'categories',
      overrideAccess: true,
      pagination: false,
      depth: 0,
      select: { kind: true, parent: true },
    }),
    getCoPurchases(),
  ])
  // Leaf categories: ordinary ones (not brands or collections like «Хіти продажів») with no sub-categories
  const parents = new Set(cats.map((c) => idOf(c.parent)).filter(Boolean))
  const leaf = new Set(
    cats
      .filter((c) => (c.kind ?? 'category') === 'category' && !parents.has(c.id))
      .map((c) => c.id),
  )

  const leaveOut = new Set([...seeds, ...skip, ...(await packagingIDs(payload))])
  const score = new Map<number, number>()
  const add = (id: number, points: number) => {
    if (id && !leaveOut.has(id)) score.set(id, (score.get(id) ?? 0) + points)
  }
  const near = new Map<number, number>() // leaf category → weight
  for (const product of docs) {
    const v = viewed.indexOf(product.id)
    const weight = v >= 0 ? 1 / (v + 1) : 0.4 // a saved product counts like a view from a while ago
    ;(product.boughtTogether ?? []).map(idOf).forEach((id, r) => add(id, weight * (3 / (r + 1))))
    // A pair bought together once may be chance; it counts once it repeats
    ;(co[product.id] ?? []).forEach(([id, n], r) =>
      add(id, weight * (n >= 2 ? (2 * Math.min(n, 4)) / (r + 1) : 0.15)),
    )
    ;(product.relatedProducts ?? []).map(idOf).forEach((id, r) => add(id, weight * (1.5 / (r + 1))))
    for (const c of (product.categories ?? []).map(idOf))
      if (leaf.has(c)) near.set(c, (near.get(c) ?? 0) + weight)
  }
  if (near.size) {
    const { docs: same } = await payload.find({
      collection: 'products',
      overrideAccess: true,
      where: {
        and: [{ categories: { in: [...near.keys()] } }, { _status: { equals: 'published' } }],
      },
      pagination: false,
      depth: 0,
      select: { categories: true },
    })
    // A small, precise category («Колаген та Anti-Age») says more than a big one («Нутрієнти»); matches add up
    const size = new Map<number, number>()
    for (const p of same)
      for (const c of (p.categories ?? []).map(idOf))
        if (near.has(c)) size.set(c, (size.get(c) ?? 0) + 1)
    for (const p of same) {
      const w = (p.categories ?? [])
        .map(idOf)
        .reduce((sum, c) => sum + (near.get(c) ?? 0) / Math.sqrt(size.get(c) ?? 1), 0)
      add(p.id, 2 * w)
    }
  }
  const out = [...score.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id)
  if (out.length < limit)
    for (const id of await hitIDs(payload)) if (!leaveOut.has(id) && !out.includes(id)) out.push(id)
  return out.slice(0, limit + 6)
}

/** Gift packaging (Bundles global → gift wraps): ordinary products in the catalogue, but never worth recommending. */
export async function packagingIDs(payload: Payload): Promise<number[]> {
  const g = (await payload
    .findGlobal({ slug: 'bundles', overrideAccess: true, depth: 0 })
    .catch(() => null)) as {
    gift?: { wraps?: unknown[] | null } | null
  } | null
  return (g?.gift?.wraps ?? []).map(idOf).filter((x): x is number => typeof x === 'number' && x > 0)
}
