// The quantity tiles under «2+1» / «2-й −50%» (lib/discounts/promoBadges groupSum) and a promo's unit price
// (promoPrice) ask exactly what the discounts engine asks in the cart, for many prices and quantities. Vitest.
import { describe, expect, it } from 'vitest'

import { priceCart } from '@/lib/discounts/engine'
import type { EngineDiscount } from '@/lib/discounts/engineTypes'
import { groupSum, promoPrice, type PromoBadge, type PromoGroup } from '@/lib/discounts/promoBadges'

const scope = {
  all: true,
  products: [],
  categories: [],
  excludeProducts: [],
  excludeCategories: [],
  skipSale: false,
}
const discount = (id: string, benefit: EngineDiscount['benefit']): EngineDiscount => ({
  id,
  title: id,
  benefit,
  scope,
  automatic: true,
  appliesToOrder: false,
  minSubtotal: 0,
  minQuantity: 0,
  priority: 0,
  combines: { product: true, order: true, shipping: true },
})
const tiers = [
  { quantity: 2, percent: 5 },
  { quantity: 3, percent: 10 },
]
const cart = (benefit: EngineDiscount['benefit'], price: number, quantity: number, tiered = true) =>
  priceCart({
    lines: [{ product: 1, variant: null, price, quantity, categories: [], onSale: false }],
    candidates: [
      discount('promo', benefit),
      ...(tiered ? [discount('volume', { type: 'volume', tiers: { 1: tiers } })] : []),
    ],
    shippingThreshold: 0,
  }).goods

const CASES: [string, PromoGroup, EngineDiscount['benefit']][] = [
  [
    '2+1',
    { size: 3, given: 1, percent: 100, maxUses: 0 },
    { type: 'bxgy', buyQty: 2, getQty: 1, getPercent: 100, maxUses: 0 },
  ],
  [
    '2+1 once',
    { size: 3, given: 1, percent: 100, maxUses: 1 },
    { type: 'bxgy', buyQty: 2, getQty: 1, getPercent: 100, maxUses: 1 },
  ],
  [
    '2nd -50%',
    { size: 2, given: 1, percent: 50, maxUses: 0 },
    { type: 'nthItem', nth: 2, percent: 50 },
  ],
]

describe('promo prices on the product page equal the cart', () => {
  for (const [name, group, benefit] of CASES)
    it(name, () => {
      for (const price of [17700, 25500, 26300, 34650, 47150])
        for (let q = 1; q <= 8; q++)
          expect(groupSum(group, price, q, tiers), `${price} × ${q}`).toBe(cart(benefit, price, q))
    })

  it('a percent on every unit is whole hryvnias, as in the cart', () => {
    const badge = { unit: { percent: 10 } } as PromoBadge
    for (const price of [18900, 30900, 39800, 16300])
      expect(promoPrice(badge, price)).toBe(cart({ type: 'percent', percent: 10 }, price, 1, false))
  })
})
