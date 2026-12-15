// Set rules (lib/bundles applyBundles): a «Купують разом» set counts only with its main product in the cart, so a
// hand-made claim of two offered products gets no discount; a plain builder set is unaffected. Vitest.
import { describe, expect, it } from 'vitest'

import { applyBundles, type BundleDef } from '@/lib/bundles'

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
