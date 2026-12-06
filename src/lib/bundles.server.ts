// The bundle builders for pricing (server): the «Набори-конструктори» global turned into BundleDef[] (lib/bundles) —
// the allowed products resolved from the list and the category (published; with variants only when the builder takes
// them), the tiers cleaned, how many units of one product («repeat»).
// Used by placeOrder and GET /next/bundles; bundleGift() = the «Зробити подарунком» offer for the builder pages. Payload Local API.
import type { Payload } from 'payload'

import { cleanTiers, type BundleDef } from './bundles'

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
}

const idOf = (v: number | { id: number } | null | undefined) => (v && typeof v === 'object' ? v.id : (v ?? null))

export async function bundleDefs(payload: Payload): Promise<BundleDef[]> {
  const g = (await payload.findGlobal({ slug: 'bundles', depth: 0, overrideAccess: true })) as { builders?: Builder[] | null }
  const builders = (g.builders ?? []).filter((b) => b.enabled !== false && b.slug && b.title)
  const out: BundleDef[] = []
  for (const b of builders) {
    const listed = (b.products ?? []).map(idOf).filter((x): x is number => !!x)
    const cat = idOf(b.category)
    const or = [...(listed.length ? [{ id: { in: listed } }] : []), ...(cat ? [{ categories: { in: [cat] } }] : [])]
    if (!or.length) continue
    const { docs } = await payload.find({
      collection: 'products',
      // Products with variants only when the builder takes them (the buyer then picks a variant)
      where: { and: [{ _status: { equals: 'published' } }, ...(b.variants ? [] : [{ enableVariants: { not_equals: true } }]), { or }] } as never,
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { title: true },
    })
    const tiers = cleanTiers(b.tiers)
    if (!tiers.length) continue
    out.push({
      slug: b.slug!,
      title: b.title!,
      tiers,
      productIds: docs.map((d) => d.id),
      max: Math.max(2, Math.min(8, b.slots ?? 5)),
      repeat: Math.max(1, Math.min(5, b.repeat ?? 1)),
      variants: !!b.variants,
    })
  }
  return out
}

export type GiftWrap = { id: number; title: string; price: number; image: string | null; inStock: boolean; text: string }
export type GiftOffer = { card: boolean; wraps: GiftWrap[] }

/** «Зробити подарунком» for the builder pages: the free card and the packaging products (published, priced), or null when off. */
export async function bundleGift(payload: Payload): Promise<GiftOffer | null> {
  const g = (await payload.findGlobal({ slug: 'bundles', depth: 0, overrideAccess: true })) as {
    gift?: { enabled?: boolean | null; card?: boolean | null; wraps?: (number | { id: number })[] | null } | null
  }
  if (!g.gift?.enabled) return null
  const ids = (g.gift.wraps ?? []).map(idOf).filter((x): x is number => !!x)
  const wraps: GiftWrap[] = []
  if (ids.length) {
    const { docs } = await payload.find({
      collection: 'products',
      where: { and: [{ id: { in: ids } }, { _status: { equals: 'published' } }, { enableVariants: { not_equals: true } }] } as never,
      pagination: false,
      depth: 1,
      overrideAccess: true,
      select: { title: true, priceInUAH: true, inventory: true, gallery: true, meta: { description: true } },
    })
    for (const id of ids) {
      const d = docs.find((x) => x.id === id) as
        | { id: number; title: string; priceInUAH?: number | null; inventory?: number | null; gallery?: { image?: unknown }[] | null; meta?: { description?: string | null } | null }
        | undefined
      if (!d || !d.priceInUAH) continue
      const img = d.gallery?.[0]?.image
      wraps.push({
        id: d.id,
        title: d.title,
        price: d.priceInUAH,
        image: img && typeof img === 'object' ? ((img as { url?: string | null }).url ?? null) : null,
        inStock: (d.inventory ?? 0) > 0,
        text: d.meta?.description ?? '',
      })
    }
  }
  const card = g.gift.card !== false
  if (!card && !wraps.length) return null
  return { card, wraps }
}
