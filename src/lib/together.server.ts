// The «Часто купують разом» set discount (server): the block on a product page (components/product/BoughtTogether)
// adds the checked products together with a claim { slug: 'together-<product id>', products, variants } (lib/bundles
// claims, kept in the browser like the «Збери набір» sets). Here such claims become bundle rules for the discounts
// engine — but only for products the server itself would offer with that product (lib/recommendations.server
// boughtTogetherIDs) and not marked «Без знижки за комплект», so a hand-made claim can't discount anything else.
// The percent is CheckoutSettings «Комплект "Часто купують разом"» (empty / 0 = no discount, the block only picks).
// From 2 products of the set. Used by lib/discounts/server (cart, checkout, order). Payload Local API.
import type { Payload } from 'payload'

import type { BundleClaim, BundleDef } from '@/lib/bundles'
import { boughtTogetherIDs } from '@/lib/recommendations.server'
import type { Product } from '@/payload-types'

export const TOGETHER_PREFIX = 'together-'
export const TOGETHER_TITLE = 'Комплект «Купують разом»'

/** The shop's set discount, percent (0 = off). */
export async function togetherPercent(payload: Payload): Promise<number> {
  const s = (await payload.findGlobal({
    slug: 'checkout-settings',
    depth: 0,
    overrideAccess: true,
  })) as { together?: { percent?: number | null } | null }
  const p = Number(s.together?.percent ?? 0)
  return p > 0 && p <= 50 ? p : 0
}

/** Goods with an old price take no second discount (the shop has a ceiling for all discounts: maxDiscountPercent). */
export async function saleLocked(payload: Payload): Promise<boolean> {
  const s = await payload.findGlobal({
    slug: 'checkout-settings',
    depth: 0,
    overrideAccess: true,
    select: { maxDiscountPercent: true },
  })
  return (s.maxDiscountPercent ?? 0) > 0
}

/** Bundle rules for the buyer's «Купують разом» claims (one per main product). */
export async function togetherDefs(payload: Payload, claims: BundleClaim[]): Promise<BundleDef[]> {
  const mains = [
    ...new Set(
      claims
        .filter((c) => c.slug.startsWith(TOGETHER_PREFIX))
        .map((c) => Number(c.slug.slice(TOGETHER_PREFIX.length))),
    ),
  ].filter((n) => Number.isInteger(n) && n > 0)
  if (!mains.length) return []
  const percent = await togetherPercent(payload)
  if (!percent) return []
  const lockSale = await saleLocked(payload)
  const out: BundleDef[] = []
  for (const id of mains.slice(0, 5)) {
    const main = (await payload
      .findByID({ collection: 'products', id, depth: 0, overrideAccess: true })
      .catch(() => null)) as Product | null
    if (!main || main._status !== 'published') continue
    const offered = await boughtTogetherIDs(main)
    const ids = [main.id, ...offered]
    const { docs } = await payload.find({
      collection: 'products',
      where: {
        and: [
          { id: { in: ids } },
          { _status: { equals: 'published' } },
          { noSetDiscount: { not_equals: true } },
        ],
      },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { title: true, priceInUAH: true, compareAtPriceInUAH: true },
    })
    const allowed = docs
      .filter((d) => !lockSale || (d.compareAtPriceInUAH ?? 0) <= (d.priceInUAH ?? 0))
      .map((d) => d.id)
    if (allowed.length < 2) continue
    out.push({
      slug: `${TOGETHER_PREFIX}${main.id}`,
      title: TOGETHER_TITLE,
      tiers: [{ count: 2, percent }],
      productIds: allowed,
      max: 4,
      repeat: 1,
      variants: true,
      must: main.id,
    })
  }
  return out
}
