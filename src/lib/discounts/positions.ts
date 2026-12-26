// «Рахувати весь кошик» (globals/Bundles countCart): one set builder whose tiers count every unit of its goods in the
// cart, whether they were picked in the builder or not, and a ready set as the number of things inside it (products.setPieces):
// a set of 6 alone is «6 позицій −10%», with a burger it is 7 → −15%, the same as picking those 7 one by one. The percent is an
// ordinary automatic product discount for the engine; goods with an old price count but get nothing more. Sets put
// together in builders whose goods it covers keep only their card in the cart (cartDefs: no discount of their own).
// Used by lib/discounts/server (cart, checkout, order), promoBadges.server (a ready set's own price), lib/bundles.server. Pure.
import { pluralUk } from '@/lib/plural'

import { bundlePercent, nextTier, type BundleDef, type BundleTier } from '../bundles'

import type { EngineDiscount } from './engineTypes'

export type CountingRule = {
  slug: string
  /** The builder's short name («Кухня»). */
  name: string
  tiers: BundleTier[]
  category: number | null
  products: number[]
}
type Counted = { product: number; quantity: number; categories: number[]; pieces: number }

const word = (n: number) => pluralUk(n, ['позиція', 'позиції', 'позицій'])

/** How many things one unit of a product is: a ready set as its contents, anything else 1. */
export const piecesOf = (p: { setPieces?: number | null }) =>
  Math.max(1, Math.min(50, Math.floor(p.setPieces ?? 1)))

/** Does the rule count this product: the builder's goods and every ready set with its number of things. */
export const counts = (
  r: CountingRule,
  l: { product: number; categories: number[]; pieces: number },
) =>
  l.pieces > 1 ||
  r.products.includes(l.product) ||
  (r.category !== null && l.categories.includes(r.category))

/** The rule's discount for this cart (null below the first tier) and «Ще 1 позиція — і −15%». */
export function positionsDiscount(
  r: CountingRule,
  lines: Counted[],
): { discount: EngineDiscount | null; hint: string | null } {
  const mine = lines.filter((l) => counts(r, l))
  const n = mine.reduce((s, l) => s + l.quantity * l.pieces, 0)
  if (!n) return { discount: null, hint: null }
  const percent = bundlePercent(r.tiers, n)
  const next = nextTier(r.tiers, n)
  const need = next ? next.count - n : 0
  return {
    discount: percent
      ? {
          id: 'positions',
          title: `${r.name}: ${n} ${word(n)}, −${percent}%`,
          automatic: true,
          appliesToOrder: false,
          scope: {
            all: false,
            products: [...new Set(mine.map((l) => l.product))],
            categories: [],
            excludeProducts: [],
            excludeCategories: [],
            skipSale: true,
          },
          benefit: { type: 'percent', percent },
          minSubtotal: 0,
          minQuantity: 0,
          combines: { product: true, order: true, shipping: true },
          priority: 0,
        }
      : null,
    // Only when the next tier is close: «ще 4 позиції» after one toy is noise
    hint:
      next && need <= 2 ? `${r.name}: ще ${need} ${word(need)} — і знижка −${next.percent}%` : null,
  }
}

/** The builders as the cart counts them: those whose goods the counting builder covers only keep the set together. */
export function cartDefs(defs: BundleDef[]): BundleDef[] {
  const main = defs.find((d) => d.countCart)
  if (!main) return defs
  const mine = new Set(main.productIds)
  return defs.map((d) =>
    d.productIds.every((p) => mine.has(p))
      ? { ...d, gift: undefined, tiers: d.tiers.map((t) => ({ ...t, percent: 0 })) }
      : d,
  )
}
