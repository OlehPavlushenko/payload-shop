// The bundle builders for pricing (server): the «Набори-конструктори» global turned into BundleDef[] (lib/bundles) —
// the allowed products resolved from the list and the category (published; with variants only when the builder takes
// them), the tiers cleaned, how many units of one product («repeat»), the gift for a full set (topGift: price, stock).
// bundlePresets(): a builder's «Готові набори» for its page.
// Used by placeOrder and GET /next/bundles; bundleGift() = the «Зробити подарунком» offer for the builder pages. Payload Local API.
import { featureOn } from '@/lib/features'
import type { Payload } from 'payload'

import { cleanTiers, givesDiscount, type BundleDef } from './bundles'
import type { CountingRule } from './discounts/positions'

type Builder = {
  slug?: string | null
  title?: string | null
  enabled?: boolean | null
  slots?: number | null
  category?: number | { id: number } | null
  products?: (number | { id: number })[] | null
  tiers?: { count?: number | null; percent?: number | null }[] | null
  repeat?: number | null
  variants?: boolean | null
  countCart?: boolean | null
  short?: string | null
  topGift?: (number | { id: number })[] | null
}

/** «Не рахувати товари, дешевші за, ₴», in kopecks (0 = every product counts). */
const countFrom = (g: { countFrom?: number | null }) => Math.max(0, g.countFrom ?? 0) * 100

/** Query conditions leaving out products too small for a set; a product priced only in its variants stays. */
export const bigEnough = (minPrice: number) =>
  minPrice
    ? [
        {
          or: [{ priceInUAH: { greater_than_equal: minPrice } }, { priceInUAH: { exists: false } }],
        },
      ]
    : []

const idOf = (v: number | { id: number } | null | undefined) =>
  v && typeof v === 'object' ? v.id : (v ?? null)

export async function bundleDefs(payload: Payload): Promise<BundleDef[]> {
  // The app «Збери набір» off: no builders anywhere — the pages 404, the cart and the order count no sets
  if (!featureOn('bundles')) return []
  const g = (await payload.findGlobal({ slug: 'bundles', depth: 0, overrideAccess: true })) as {
    builders?: Builder[] | null
    countFrom?: number | null
  }
  const minPrice = countFrom(g)
  const builders = (g.builders ?? []).filter((b) => b.enabled !== false && b.slug && b.title)
  const out: BundleDef[] = []
  for (const b of builders) {
    const listed = (b.products ?? []).map(idOf).filter((x): x is number => !!x)
    const cat = idOf(b.category)
    const or = [
      ...(listed.length ? [{ id: { in: listed } }] : []),
      ...(cat ? [{ categories: { in: [cat] } }] : []),
    ]
    if (!or.length) continue
    const { docs } = await payload.find({
      collection: 'products',
      // Products with variants only when the builder takes them (the buyer then picks a variant)
      where: {
        and: [
          { _status: { equals: 'published' } },
          ...(b.variants ? [] : [{ enableVariants: { not_equals: true } }]),
          ...bigEnough(minPrice),
          { or },
        ],
      } as never,
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { title: true },
    })
    const tiers = cleanTiers(b.tiers)
    if (!tiers.length) continue
    // The gift for a full set (a discount too, so only with one): a published product without variants, with a price; out of stock = not given
    const giftId = (givesDiscount(tiers) ? (b.topGift ?? []) : [])
      .map(idOf)
      .find((x): x is number => !!x)
    const gp = giftId
      ? ((await payload
          .findByID({ collection: 'products', id: giftId, depth: 1, overrideAccess: true })
          .catch(() => null)) as {
          id: number
          title: string
          _status?: string | null
          enableVariants?: boolean | null
          priceInUAH?: number | null
          inventory?: number | null
          gallery?: { image?: unknown }[] | null
        } | null)
      : null
    const gimg = gp?.gallery?.[0]?.image
    const gift =
      gp && gp._status === 'published' && !gp.enableVariants && gp.priceInUAH
        ? {
            product: gp.id,
            price: gp.priceInUAH,
            title: gp.title,
            image:
              gimg && typeof gimg === 'object'
                ? ((gimg as { url?: string | null }).url ?? null)
                : null,
            available: (gp.inventory ?? 0) > 0,
            left: gp.inventory ?? 0,
          }
        : undefined
    out.push({
      slug: b.slug!,
      title: b.title!,
      tiers,
      productIds: docs.map((d) => d.id),
      max: Math.max(2, Math.min(8, b.slots ?? 5)),
      repeat: Math.max(1, Math.min(5, b.repeat ?? 1)),
      variants: !!b.variants,
      ...(b.countCart ? { countCart: true } : {}),
      ...(gift ? { gift } : {}),
    })
  }
  return out
}

/** The builders whose tiers count the whole cart («Рахувати весь кошик»). Reads only the global. */
export async function countingRules(payload: Payload): Promise<CountingRule[]> {
  if (!featureOn('bundles')) return []
  const g = (await payload.findGlobal({ slug: 'bundles', depth: 0, overrideAccess: true })) as {
    builders?: Builder[] | null
    countFrom?: number | null
  }
  const minPrice = countFrom(g)
  return (g.builders ?? []).flatMap((b) => {
    const tiers = cleanTiers(b.tiers)
    if (!b.countCart || b.enabled === false || !b.slug || !b.title || !givesDiscount(tiers))
      return []
    return [
      {
        slug: b.slug,
        name: b.short || b.title,
        tiers,
        category: idOf(b.category),
        minPrice,
        products: (b.products ?? []).map(idOf).filter((x): x is number => !!x),
      },
    ]
  })
}

export type GiftWrap = {
  id: number
  title: string
  price: number
  image: string | null
  inStock: boolean
  text: string
}
export type GiftOffer = { card: boolean; wraps: GiftWrap[] }

/** «Зробити подарунком» for the builder pages: the free card and the packaging products (published, priced), or null when off. */
export async function bundleGift(payload: Payload): Promise<GiftOffer | null> {
  const g = (await payload.findGlobal({ slug: 'bundles', depth: 0, overrideAccess: true })) as {
    gift?: {
      enabled?: boolean | null
      card?: boolean | null
      wraps?: (number | { id: number })[] | null
    } | null
  }
  if (!g.gift?.enabled || !featureOn('bundles')) return null
  const ids = (g.gift.wraps ?? []).map(idOf).filter((x): x is number => !!x)
  const wraps: GiftWrap[] = []
  if (ids.length) {
    const { docs } = await payload.find({
      collection: 'products',
      where: {
        and: [
          { id: { in: ids } },
          { _status: { equals: 'published' } },
          { enableVariants: { not_equals: true } },
        ],
      } as never,
      pagination: false,
      depth: 1,
      overrideAccess: true,
      select: {
        title: true,
        priceInUAH: true,
        inventory: true,
        gallery: true,
        meta: { description: true },
      },
    })
    for (const id of ids) {
      const d = docs.find((x) => x.id === id) as
        | {
            id: number
            title: string
            priceInUAH?: number | null
            inventory?: number | null
            gallery?: { image?: unknown }[] | null
            meta?: { description?: string | null } | null
          }
        | undefined
      if (!d || !d.priceInUAH) continue
      const img = d.gallery?.[0]?.image
      wraps.push({
        id: d.id,
        title: d.title,
        price: d.priceInUAH,
        image:
          img && typeof img === 'object' ? ((img as { url?: string | null }).url ?? null) : null,
        inStock: (d.inventory ?? 0) > 0,
        text: d.meta?.description ?? '',
      })
    }
  }
  const card = g.gift.card !== false
  if (!card && !wraps.length) return null
  return { card, wraps }
}

export type BundlePreset = { title: string; products: number[] }

/** A builder's «Готові набори» (title + products, as saved; the page keeps only the products it offers). */
export async function bundlePresets(payload: Payload, slug: string): Promise<BundlePreset[]> {
  const g = (await payload.findGlobal({ slug: 'bundles', depth: 0, overrideAccess: true })) as {
    builders?:
      | {
          slug?: string | null
          presets?:
            { title?: string | null; products?: (number | { id: number })[] | null }[] | null
        }[]
      | null
  }
  const b = (g.builders ?? []).find((x) => x.slug === slug)
  return (b?.presets ?? [])
    .map((p) => ({
      title: p.title ?? '',
      products: (p.products ?? []).map(idOf).filter((x): x is number => !!x),
    }))
    .filter((p) => p.title && p.products.length)
}
