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
  const own = positionsDiscount([rule], lines).discount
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
    expect(r.applied[0].title).toBe('Кухня: 7 товарів, −15%')
    expect(r.goods).toBe(239700 + 55200)
  })
  it('two of one toy are two positions; other goods neither count nor get it', () => {
    const r = price([line(1, 100, { quantity: 3 }), line(2, 620, { categories: [3] })])
    expect(r.goods).toBe(28500 + 62000)
  })
  it('says what is missing only when it is close', () => {
    expect(positionsDiscount([rule], [SET]).hints).toEqual(['Кухня: ще 1 товар — і знижка −15%'])
    expect(positionsDiscount([rule], [BURGER]).hints).toEqual(['Кухня: ще 2 товари — і знижка −5%'])
    expect(positionsDiscount([rule], [line(1, 100, { quantity: 7 })]).hints).toEqual([])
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

describe('each set by itself', () => {
  const R: CountingRule = {
    ...rule,
    tiers: [
      { count: 3, percent: 3 },
      { count: 5, percent: 7 },
      { count: 7, percent: 11 },
    ],
  }
  const SORT: CountingRule = { ...R, slug: 'sorters', name: 'Сортери', category: 3 }
  const def = { max: 7, tiers: R.tiers }
  const defs = [
    {
      ...def,
      slug: 'kitchen',
      title: 'Кухня',
      productIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 49],
      countCart: true,
    },
    { ...def, slug: 'garden', title: 'Город', productIds: [1, 2, 3, 4, 5] },
    { ...def, slug: 'cafe', title: 'Кафе', productIds: [6, 7, 8, 9, 10] },
    {
      ...def,
      slug: 'sorters',
      title: 'Сортери',
      productIds: [31, 32, 33, 34, 35],
      countCart: true,
    },
  ]
  const claims = [
    { slug: 'garden', products: [1, 2, 3, 4, 5] },
    { slug: 'cafe', products: [6, 7, 8, 9, 10] },
  ]
  const garden = [1, 2, 3, 4, 5].map((p) => line(p, 100))
  const cafe = [6, 7, 8, 9, 10].map((p) => line(p, 200))
  const cart = (lines: ReturnType<typeof line>[], c = claims) => {
    const own = positionsDiscount([R, SORT], lines, defs, c)
    const bundle: EngineDiscount = {
      ...code(0),
      id: 'bundle',
      code: null,
      automatic: true,
      appliesToOrder: false,
      benefit: { type: 'bundle', defs: cartDefs(defs), claims: c },
    }
    const r = priceCart({
      lines,
      candidates: [...(own.discount ? [own.discount] : []), bundle],
      shippingThreshold: 0,
      maxPercent: 15,
    })
    return { ...r, setHints: own.hints }
  }
  const percents = (r: ReturnType<typeof cart>) => r.sets.map((s) => [s.slug, s.percent, s.count])

  it('two sets of 5 are −7% each, not 10 → −11%', () => {
    const r = cart([...garden, ...cafe])
    expect(percents(r)).toEqual([
      ['garden', 7, undefined],
      ['cafe', 7, undefined],
    ])
    expect(r.discountTotal).toBe(3500 + 7000)
    expect(r.setHints).toEqual(['Кухня: ще 2 товари — і знижка −11% на набір «Кафе»'])
  })
  it('two burgers lift only one of them, the dearer', () => {
    const r = cart([...garden, ...cafe, line(49, 100, { quantity: 2 })])
    expect(percents(r)).toEqual([
      ['garden', 7, undefined],
      ['cafe', 11, 7],
    ])
    expect(r.discountTotal).toBe(3500 + 11000 + 2200)
    expect(r.lines[10].discounts[0].title).toBe('Разом із «Кафе»: 7 товарів, −11%')
  })
  it('one burger changes no set and gets its percent', () => {
    const r = cart([...garden, ...cafe, line(49, 100)])
    expect(percents(r).map((s) => s[1])).toEqual([7, 7])
    expect(r.discountTotal).toBe(3500 + 7000 + 700)
    // The hint names the set the second one will lift
    expect(r.setHints).toEqual(['Кухня: ще 1 товар — і знижка −11% на набір «Кафе»'])
  })
  it('four burgers lift both', () =>
    expect(
      percents(cart([...garden, ...cafe, line(49, 100, { quantity: 4 })])).map((s) => s[1]),
    ).toEqual([11, 11]))
  it('two copies of a ready set count apart', () => {
    const r = cart([line(29, 1000, { categories: [2], pieces: 5, quantity: 2 })], [])
    expect(r.discountTotal).toBe(14000)
  })
  it('sorters count apart from the kitchen, each with its own hint', () => {
    const sorters = [31, 32, 33, 34].map((p) => line(p, 100, { categories: [3] }))
    const r = cart([...garden, ...sorters], [claims[0]])
    expect(r.discountTotal).toBe(3500 + 1200)
    expect(r.setHints).toEqual([
      'Кухня: ще 2 товари — і знижка −11%',
      'Сортери: ще 1 товар — і знижка −7%',
    ])
    expect(
      cart([...garden, ...sorters, line(35, 100, { categories: [3] })], [claims[0]]).discountTotal,
    ).toBe(7000)
  })
  it('never costs the buyer more when a toy is added', () => {
    let before = 0
    for (let n = 0; n <= 12; n++) {
      const off = cart([
        ...garden,
        ...cafe,
        ...(n ? [line(49, 150, { quantity: n })] : []),
      ]).discountTotal
      expect(off).toBeGreaterThanOrEqual(before)
      before = off
    }
  })
  it('never less when a toy is added, sets of different sizes and prices, any order of the lines', () => {
    const small = [{ slug: 'garden', products: [1, 2, 3] }, claims[1]]
    for (const [a, b, c] of [
      [333, 500, 100],
      [2000, 100, 100],
      [100, 1000, 900],
    ]) {
      const base = [
        ...[1, 2, 3].map((p) => line(p, a)),
        ...cafe.map((l) => ({ ...l, price: b * 100 })),
      ]
      let before = 0
      for (let n = 0; n <= 9; n++) {
        const extra = n ? [line(49, c, { quantity: n }), line(48, 50)] : []
        const off = cart([...base, ...extra], small).discountTotal
        expect(cart([...extra].reverse().concat(base), small).discountTotal).toBe(off)
        // Whole hryvnias: a rounding step per set
        expect(off).toBeGreaterThanOrEqual(before - 200)
        before = off
      }
    }
  })
  it('the hint names the set that grows', () => {
    const small = [{ slug: 'garden', products: [1, 2, 3] }, claims[1]]
    const base = [
      ...[1, 2, 3].map((p) => line(p, 2000)),
      ...cafe.map((l) => ({ ...l, price: 10000 })),
    ]
    const hint = cart([...base, line(49, 100)], small).setHints[0]
    expect(hint).toBe('Кухня: ще 1 товар — і знижка −7% на набір «Город»')
    expect(percents(cart([...base, line(49, 100, { quantity: 2 })], small))).toEqual([
      ['garden', 7, 5],
      ['cafe', 7, undefined],
    ])
  })
  it('copies of a ready set at different percents are both named', () => {
    const r = cart(
      [line(29, 1000, { categories: [2], pieces: 5, quantity: 3 }), line(49, 100, { quantity: 2 })],
      [],
    )
    expect(r.discountTotal).toBe(11000 + 14000 + 2200)
    expect(r.lines[0].discounts[0].title).toBe(
      'Набір і товари поруч: 7 товарів, −11%; У наборі 5 товарів, −7%',
    )
  })
  it('a unit another set took is not in two cards', () => {
    const lines = [
      line(1, 3000),
      ...[2, 3, 4, 5].map((p) => line(p, 100)),
      line(99, 3000, { categories: [9] }),
    ]
    const own = positionsDiscount([R], lines, defs, [claims[0]])
    const r = priceCart({
      lines,
      candidates: [
        own.discount!,
        {
          ...code(0),
          id: 'bundle',
          code: null,
          automatic: true,
          appliesToOrder: false,
          benefit: {
            type: 'bundle',
            defs: [
              {
                slug: 'pair',
                title: 'Разом',
                productIds: [1, 99],
                max: 2,
                tiers: [{ count: 2, percent: 15 }],
              },
              ...cartDefs(defs),
            ],
            claims: [claims[0], { slug: 'pair', products: [1, 99] }],
          },
        },
      ],
      shippingThreshold: 0,
      maxPercent: 15,
    })
    const inCards = r.sets.flatMap((s) => s.lines).filter((l) => l.index === 0)
    expect(inCards).toHaveLength(1)
    expect(r.sets.find((s) => s.slug === 'garden')?.lines).toHaveLength(4)
  })
  it('a set that lost a product below the first tier is loose goods', () => {
    const r = cart([line(1, 100), line(2, 100), ...cafe])
    expect(percents(r)).toEqual([['cafe', 11, 7]])
  })
})

describe('goods too small to count', () => {
  const min: CountingRule = {
    ...rule,
    tiers: [
      { count: 3, percent: 3 },
      { count: 5, percent: 5 },
      { count: 7, percent: 8 },
    ],
    minPrice: 15000,
  }
  const dear = [1, 2, 3, 4, 5].map((id) => line(id, 800))
  const LEG = line(25, 100, { quantity: 2 })
  const groups = (lines: ReturnType<typeof line>[]) => {
    const { discount } = positionsDiscount([min], lines)
    return discount?.benefit.type === 'groups' ? discount.benefit.groups : []
  }
  it('two of them never lift five dear toys to the next tier', () => {
    const [g, ...rest] = groups([...dear, LEG])
    expect(rest).toEqual([])
    expect([g.count, g.percent]).toEqual([5, 5])
    // …and get no discount themselves
    expect([...g.own, ...g.extra].some((u) => u.index === 5)).toBe(false)
  })
  it('alone they give nothing and no hint', () => {
    expect(positionsDiscount([min], [line(25, 100, { quantity: 9 })])).toEqual({
      discount: null,
      hints: [],
    })
  })
  it('the hint does not count them', () =>
    expect(positionsDiscount([min], [...dear.slice(0, 3), LEG]).hints).toEqual([
      'Кухня: ще 2 товари — і знижка −5%',
    ]))
  it('a thing of exactly the limit counts', () =>
    expect(groups([line(1, 800), line(2, 800), line(3, 150)])[0].count).toBe(3))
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
