// Set rules (lib/bundles applyBundles): a «Купують разом» set counts only with its main product in the cart, so a
// hand-made claim of two offered products gets no discount; a plain builder set is unaffected. A builder without a
// discount (0%): the set stays together in the cart and the order, no sum changes, a promo code works on it. Vitest.
import { describe, expect, it } from 'vitest'

import { splitCart } from '@/components/Cart/CartSets'
import { discountRowsOf } from '@/components/Cart/lines'
import { applyBundles, cleanTiers, type BundleClaim, type BundleDef } from '@/lib/bundles'
import { priceCart } from '@/lib/discounts/engine'
import type { EngineDiscount } from '@/lib/discounts/engineTypes'

const together: BundleDef = {
  slug: 'together-1',
  title: 'Разом',
  tiers: [{ count: 2, percent: 10 }],
  productIds: [1, 2, 3],
  max: 4,
  repeat: 1,
  variants: true,
  must: 1,
}
const builder: BundleDef = {
  slug: 'detox',
  title: 'Детокс',
  tiers: [{ count: 2, percent: 10 }],
  productIds: [2, 3],
  max: 4,
  repeat: 1,
}
const line = (product: number, price = 50000) => ({ product, variant: null, price, quantity: 1 })

describe('applyBundles', () => {
  it('a together set without its main product gives nothing', () => {
    const r = applyBundles(
      [together],
      [{ slug: 'together-1', products: [2, 3] }],
      [line(2), line(3)],
    )
    expect(r.discount).toBe(0)
    expect(r.groups).toEqual([])
  })
  it('a together set with its main product in the cart counts', () => {
    const r = applyBundles(
      [together],
      [{ slug: 'together-1', products: [1, 2] }],
      [line(1), line(2)],
    )
    expect(r.groups).toHaveLength(1)
    expect(r.discount).toBeGreaterThan(0)
  })
  it('a builder set needs no main product', () => {
    const r = applyBundles([builder], [{ slug: 'detox', products: [2, 3] }], [line(2), line(3)])
    expect(r.groups).toHaveLength(1)
  })
})

describe('a builder without a discount', () => {
  const plain: BundleDef = { ...builder, tiers: cleanTiers([{ count: 2, percent: 0 }]) }
  const claims: BundleClaim[] = [{ slug: 'detox', products: [2, 3] }]
  const all = {
    all: true,
    products: [],
    categories: [],
    excludeProducts: [],
    excludeCategories: [],
  }
  const discount = (over: Partial<EngineDiscount>) =>
    ({
      id: 'x',
      title: 'x',
      automatic: true,
      appliesToOrder: false,
      scope: { ...all, skipSale: false },
      minSubtotal: 0,
      minQuantity: 0,
      combines: { product: true, order: true, shipping: true },
      priority: 0,
      ...over,
    }) as EngineDiscount
  const bundle = (defs: BundleDef[], c = claims) =>
    discount({ id: 'bundle', builtin: 'bundle', benefit: { type: 'bundle', defs, claims: c } })
  const cart = (candidates: EngineDiscount[], codeId?: string) =>
    priceCart({
      lines: [line(2), line(3)].map((l) => ({ ...l, categories: [], onSale: false })) as never,
      candidates,
      codeId,
      shippingThreshold: 0,
    })

  it('is a set in the browser, with nothing off and its units open to other discounts', () => {
    const r = applyBundles([plain], claims, [line(2), line(3)])
    expect(r.groups).toMatchObject([{ slug: 'detox', count: 2, percent: 0, discount: 0 }])
    expect(r.used.size).toBe(0)
    expect(r.partial).toEqual([])
  })
  it('is a set on the server too, the sum stays', () => {
    const r = cart([bundle([plain])])
    expect(r.goods).toBe(100000)
    expect(r.applied).toEqual([])
    expect(r.sets).toMatchObject([
      { claim: 0, slug: 'detox', percent: 0, lines: [{ index: 0 }, { index: 1 }] },
    ])
  })
  it('a promo code works on it', () => {
    const code = discount({
      id: 'c',
      code: 'REPEAT',
      automatic: false,
      appliesToOrder: true,
      benefit: { type: 'percent', percent: 5 },
    })
    const r = cart([bundle([plain]), code], 'c')
    expect(r.goods).toBe(95000)
    expect(r.sets).toHaveLength(1)
  })
  it('a unit in a discounted set is not shown in a second, plain one', () => {
    const paid: BundleDef = { ...builder, slug: 'beauty' }
    const r = cart([bundle([plain, paid], [{ slug: 'beauty', products: [2, 3] }, ...claims])])
    expect(r.sets.map((x) => [x.slug, x.percent])).toEqual([['beauty', 10]])
  })
  it('in the browser too the discounted set takes its units first, whatever the order they were added in', () => {
    const paid: BundleDef = { ...builder, slug: 'beauty' }
    const r = applyBundles(
      [plain, paid],
      [...claims, { slug: 'beauty', products: [2, 3] }],
      [line(2), line(3)],
    )
    expect(r.groups).toMatchObject([{ slug: 'beauty', percent: 10, claim: 1 }])
  })
  it('its card and the rest of the line add up to the line after other discounts', () => {
    const lines = [line(2), line(3)].map((l, i) => ({
      item: { quantity: i ? 1 : 3 },
      product: { id: l.product },
      variant: null,
      price: l.price,
      old: null,
    }))
    const priced = {
      lines: [
        { discounts: [{ id: 'volume', title: 'x', amount: 10000 }], total: 140000 },
        { discounts: [], total: 50000 },
      ],
      sets: [
        {
          claim: 0,
          slug: 'detox',
          title: 'Детокс',
          percent: 0,
          lines: [
            { index: 0, amount: 0 },
            { index: 1, amount: 0 },
          ],
        },
      ],
    }
    const { sets } = splitCart(lines as never, [], priced as never)
    // a third of 1 400 ₴ in whole hryvnias; 933 ₴ stay on the line
    expect(sets[0].rows.map((r) => r.after)).toEqual([46700, 50000])
  })
  it('gives no «−0 ₴» row in the summary', () => {
    const { groups } = applyBundles([plain], claims, [line(2), line(3)])
    expect(discountRowsOf(null, groups, 0)).toEqual([])
  })
  it('below its size it is not a set yet', () => {
    const r = applyBundles([plain], claims, [line(2)])
    expect(r.groups).toEqual([])
    expect(r.partial).toMatchObject([{ count: 1, need: 1, percent: 0 }])
  })
})
