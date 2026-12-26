// @vitest-environment node
// The set builder that counts the whole cart (lib/discounts/positions) and the shop's ceiling for all discounts
// (engine maxPercent): the owner's example — a ready set of 6 is −10%, with a burger 7 → −15%, as if picked one by one.
import { describe, expect, it } from 'vitest'

import { bonusMaxSpend } from '@/lib/bonuses'
import { priceCart, type EngineDiscount } from '@/lib/discounts/engine'
import { cartDefs, positionsDiscount, type CountingRule } from '@/lib/discounts/positions'

const rule: CountingRule = {
  slug: 'kitchen',
  name: 'Кухня',
  tiers: [
    { count: 3, percent: 5 },
    { count: 5, percent: 10 },
    { count: 7, percent: 15 },
  ],
  category: 1,
  products: [],
}
const line = (product: number, uah: number, x: object = {}) => ({
  product,
  variant: null,
  price: uah * 100,
  quantity: 1,
  categories: [1],
  onSale: false,
  pieces: 1,
  ...x,
})
const SET = line(29, 2820, { categories: [2], pieces: 6 })
const BURGER = line(49, 650)
const code = (percent: number): EngineDiscount => ({
  id: 'c',
  code: 'LEVA',
  title: 'Колесо',
  automatic: false,
  appliesToOrder: true,
  scope: {
    all: true,
    products: [],
    categories: [],
    excludeProducts: [],
    excludeCategories: [],
    skipSale: false,
  },
  benefit: { type: 'percent', percent },
  minSubtotal: 0,
  minQuantity: 0,
  combines: { product: true, order: false, shipping: true },
  priority: 0,
})
const price = (lines: ReturnType<typeof line>[], extra: EngineDiscount[] = [], maxPercent = 15) => {
  const own = positionsDiscount(rule, lines).discount
  return priceCart({
    lines,
    candidates: [...(own ? [own] : []), ...extra],
    codeId: extra[0]?.id,
    shippingThreshold: 0,
    maxPercent,
  })
}

describe('positions of the whole cart', () => {
  it('a ready set of 6 gets the tier of 6', () => expect(price([SET]).goods).toBe(253800))
  it('with a burger it is 7, −15% on both', () => {
    const r = price([SET, BURGER])
    expect(r.applied[0].title).toBe('Кухня: 7 позицій, −15%')
    expect(r.goods).toBe(239700 + 55200)
  })
  it('two of one toy are two positions; other goods neither count nor get it', () => {
    const r = price([line(1, 100, { quantity: 3 }), line(2, 620, { categories: [3] })])
    expect(r.goods).toBe(28500 + 62000)
  })
  it('says what is missing only when it is close', () => {
    expect(positionsDiscount(rule, [SET]).hint).toBe('Кухня: ще 1 позиція — і знижка −15%')
    expect(positionsDiscount(rule, [BURGER]).hint).toBe('Кухня: ще 2 позиції — і знижка −5%')
    expect(positionsDiscount(rule, [line(1, 100, { quantity: 7 })]).hint).toBeNull()
  })
  it('a builder inside it only keeps the set together, another keeps its discount', () => {
    const def = { title: 'x', max: 5, tiers: [{ count: 3, percent: 5 }] }
    const out = cartDefs([
      { ...def, slug: 'kitchen', productIds: [1, 2, 3], countCart: true },
      { ...def, slug: 'garden', productIds: [1, 2] },
      { ...def, slug: 'sorters', productIds: [2, 9] },
    ])
    expect(out.map((d) => d.tiers[0].percent)).toEqual([0, 0, 5])
  })
})

describe('the ceiling for all discounts', () => {
  it('cuts a code to what is left', () => {
    // 10% + 10% of the rest would be 19%
    const r = price([SET], [code(10)])
    expect(r.discountTotal).toBe(42300)
    expect(r.code?.ok).toBe(true)
  })
  it('nothing left: the code is kept for the next purchase', () => {
    const r = price([SET, BURGER], [code(10)])
    expect(r.discountTotal).toBe(52100)
    expect(r.code).toMatchObject({ ok: false, info: true })
    expect(r.code?.message).toContain('на наступну покупку')
  })
  it('goods with an old price count but get nothing more', () => {
    const sale = line(9, 360, { onSale: true, locked: true })
    const r = price([line(1, 100, { quantity: 2 }), sale], [code(10)])
    expect(r.lines[1].total).toBe(36000)
    expect(r.lines[0].discounts.length).toBeGreaterThan(0)
  })
  it('off (0): discounts add up as before', () =>
    expect(price([SET], [code(10)], 0).discountTotal).toBe(28200 + 25400))
  it('bonuses fit in what is left', () => {
    const s = { enabled: true, percent: 3, maxShare: 10 }
    expect(bonusMaxSpend(253800, s, 14100)).toBe(14100)
    expect(bonusMaxSpend(253800, s, 0)).toBe(0)
    expect(bonusMaxSpend(253800, s)).toBe(25300)
  })
})
