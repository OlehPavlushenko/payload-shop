// Scenario tests of the discounts engine (docs/DISCOUNTS.md §4 and §7.3): the worked examples П1–П11 with exact
// kopecks per line, the combinations and best-for-buyer rules, BXGY / gift / thresholds, the stored per-line split
// read by refunds and receipts, and randomised carts (the lines always add up, nothing goes below 0).
// Also the set claims' gift cleaning (lib/bundles cleanClaims). Run: `pnpm test:discounts` (node:test + tsx). Uses src/lib/discounts/engine and src/lib/discounts/lineValues.
import assert from 'node:assert/strict'
import { describe, it } from 'node:test'

import {
  allocate,
  priceCart,
  type EngineDiscount,
  type EngineLine,
  type Scope,
} from '../../src/lib/discounts/engine'
import { lineValues, receiptOffs } from '../../src/lib/discounts/lineValues'
import { CARD_MAX, cleanCard, cleanClaims } from '../../src/lib/bundles'

// ── Catalogue of the examples (prices in kopecks) ──
const CAT = { krasa: 10, health: 20, detox: 21, home: 30, biox: 90, paste: 40 }
const P = {
  pasteBiox: { product: 41, price: 20900, categories: [CAT.health, CAT.biox, CAT.paste] },
  pasteD3: { product: 40, price: 28900, categories: [CAT.health, CAT.biox, CAT.paste] },
  pasteHydro: { product: 39, price: 36900, categories: [CAT.health, CAT.biox, CAT.paste] },
  collagen: { product: 5, price: 132900, categories: [CAT.krasa, CAT.health] },
  omega: { product: 6, price: 61900, categories: [CAT.health] },
  antiAge: { product: 3, price: 202900, categories: [CAT.health] },
  detoxBox: { product: 10, price: 153900, categories: [CAT.health, CAT.detox] },
  melanin: { product: 60, price: 94900, categories: [CAT.health] },
  norm: { product: 32, price: 24900, categories: [CAT.health, CAT.detox] },
  chitosan: { product: 36, price: 45900, categories: [CAT.health, CAT.detox] },
  macrosorb: { product: 11, price: 28900, categories: [CAT.health, CAT.detox] },
  vegNorm: { product: 38, price: 53900, categories: [CAT.health, CAT.detox] },
  nightAlgae: { product: 44, price: 65900, categories: [CAT.krasa] },
  dayAlgae: { product: 43, price: 59900, categories: [CAT.krasa] },
  dishes: { product: 14, price: 16900, categories: [CAT.home] },
  stains: { product: 1, price: 20900, categories: [CAT.home] },
}
const line = (
  p: { product: number; price: number; categories: number[] },
  quantity: number,
  onSale = false,
): EngineLine => ({
  product: p.product,
  variant: null,
  price: p.price,
  quantity,
  categories: p.categories,
  onSale,
})

const ALL: Scope = {
  all: true,
  products: [],
  categories: [],
  excludeProducts: [],
  excludeCategories: [],
  skipSale: false,
}
const scope = (s: Partial<Scope>): Scope => ({ ...ALL, all: false, ...s })
const YES = { product: true, order: true, shipping: true }
const NO = { product: false, order: false, shipping: false }
const CODE = { product: true, order: false, shipping: true }
const d = (
  x: Partial<EngineDiscount> & Pick<EngineDiscount, 'id' | 'benefit'>,
): EngineDiscount => ({
  title: x.id,
  automatic: true,
  appliesToOrder: false,
  scope: ALL,
  minSubtotal: 0,
  minQuantity: 0,
  combines: YES,
  priority: 0,
  ...x,
})
const volume = (product: number) =>
  d({
    id: 'volume',
    title: 'Більше — вигідніше',
    builtin: 'volume',
    benefit: {
      type: 'volume',
      tiers: {
        [product]: [
          { quantity: 2, percent: 5 },
          { quantity: 3, percent: 10 },
        ],
      },
    },
  })

const per = (r: ReturnType<typeof priceCart>) =>
  r.lines.map((l) => l.discounts.reduce((s, x) => s + x.amount, 0))
const totals = (r: ReturnType<typeof priceCart>) => r.lines.map((l) => l.total)
const sum = (a: number[]) => a.reduce((s, x) => s + x, 0)
const run = (
  lines: EngineLine[],
  candidates: EngineDiscount[],
  codeId?: string,
  shippingThreshold = 0,
) => priceCart({ lines, candidates, codeId, shippingThreshold })

describe('allocate (largest remainder)', () => {
  it('adds up exactly and favours the biggest remainder', () => {
    assert.deepEqual(allocate(10000, [37620, 132900]), [2206, 7794])
    assert.deepEqual(allocate(1, [1, 1, 1]), [1, 0, 0])
    assert.deepEqual(allocate(0, [5, 5]), [0, 0])
  })
})

describe('Examples П1–П11', () => {
  const biox10 = d({
    id: 'biox10',
    title: '−10% на Biox',
    scope: scope({ categories: [CAT.biox] }),
    benefit: { type: 'percent', percent: 10 },
  })

  it('П1: −10% on Biox + a −100 ₴ order code, combined', () => {
    const code = d({
      id: 'c100',
      code: 'MINUS100',
      automatic: false,
      appliesToOrder: true,
      combines: CODE,
      benefit: { type: 'fixedPerOrder', amount: 10000 },
    })
    const r = run([line(P.pasteBiox, 2), line(P.collagen, 1)], [biox10, code], 'c100')
    assert.deepEqual(per(r), [4200 + 2205, 7795])
    assert.deepEqual(totals(r), [35395, 125105])
    assert.equal(sum(totals(r)), 160500)
    assert.deepEqual(r.code, { ok: true })
  })

  it('П1b: the same code «not with other discounts» wins over −10% Biox', () => {
    const code = d({
      id: 'c100',
      code: 'MINUS100',
      automatic: false,
      appliesToOrder: true,
      combines: NO,
      benefit: { type: 'fixedPerOrder', amount: 10000 },
    })
    const r = run([line(P.pasteBiox, 2), line(P.collagen, 1)], [biox10, code], 'c100')
    assert.equal(sum(totals(r)), 164700)
    assert.deepEqual(
      r.applied.map((a) => a.id),
      ['c100'],
    )
    assert.deepEqual(r.notes, ['«−10% на Biox» не діє разом із кодом MINUS100.'])
  })

  it('П2: 2+1 on toothpastes — the cheapest unit free, the sum spread over the three (no 0 ₴ line)', () => {
    const p21 = d({
      id: '2+1',
      scope: scope({ categories: [CAT.paste] }),
      benefit: { type: 'bxgy', buyQty: 2, getQty: 1, getPercent: 100, maxUses: 0 },
    })
    const r = run([line(P.pasteD3, 2), line(P.pasteHydro, 1)], [p21])
    assert.deepEqual(per(r), [17639, 11261])
    assert.equal(sum(per(r)), 28900)
    assert.equal(sum(totals(r)), 65800)
    // A free unit on a line of its own still costs something on the receipt
    const apart = run([line(P.pasteD3, 1), line(P.pasteD3, 1), line(P.pasteD3, 1)], [p21])
    assert.ok(totals(apart).every((t) => t > 0))
    assert.equal(sum(totals(apart)), 57800)
  })

  it('П3: «second −50%» beats «Більше — вигідніше» on the same units', () => {
    const nth = d({ id: 'nth', benefit: { type: 'nthItem', nth: 2, percent: 50 } })
    const r = run([line(P.omega, 2)], [nth, volume(P.omega.product)])
    assert.equal(sum(totals(r)), 92800)
    assert.deepEqual(
      r.applied.map((a) => a.id),
      ['nth'],
    )
  })

  it('П4: a shaker gift from 1 500 ₴ goes in as a 1 ₴ line', () => {
    const gift = d({
      id: 'gift',
      minSubtotal: 150000,
      benefit: {
        type: 'gift',
        product: 25,
        variant: 9,
        price: 28900,
        title: 'Шейкер Biotech Wave',
        options: 'Чорний / 500 мл',
        available: true,
      },
    })
    const r = run([line(P.antiAge, 1)], [gift])
    assert.equal(r.lines.length, 2)
    assert.equal(r.lines[1].gift, true)
    assert.equal(r.lines[1].total, 100)
    assert.equal(r.lines[1].discounts[0].amount, 28800)
    assert.equal(r.goods, 203000)
    // Below the threshold: a progress hint instead
    const less = run([line(P.collagen, 1)], [gift])
    assert.equal(less.lines.length, 1)
    assert.match(less.hints[0], /^Ще 171 ₴ — і Шейкер Biotech Wave у подарунок$/)
  })

  it('П5: free shipping from 2 000 ₴ counts after the −10% code', () => {
    const fs = d({ id: 'fs', minSubtotal: 200000, benefit: { type: 'freeShipping' } })
    const code = d({
      id: 'c10',
      code: 'MINUS10',
      automatic: false,
      appliesToOrder: true,
      combines: CODE,
      benefit: { type: 'percent', percent: 10 },
    })
    const a = run([line(P.detoxBox, 1), line(P.melanin, 1)], [fs, code], 'c10')
    assert.deepEqual(per(a), [15402, 9498])
    assert.equal(a.goods, 223900)
    assert.equal(a.freeShipping, true)
    const b = run([line(P.detoxBox, 1), line(P.omega, 1)], [fs, code], 'c10')
    assert.equal(b.goods, 194200)
    assert.equal(b.freeShipping, false)
  })

  it('П6: «Більше — вигідніше» + a −15% code «not with other discounts» → the code', () => {
    const code = d({
      id: 'spring',
      code: 'SPRING15',
      automatic: false,
      appliesToOrder: true,
      combines: NO,
      benefit: { type: 'percent', percent: 15 },
    })
    const r = run([line(P.collagen, 3)], [volume(P.collagen.product), code], 'spring')
    assert.equal(sum(totals(r)), 338900)
    assert.deepEqual(r.notes, ['«Більше — вигідніше» не діє разом із кодом SPRING15.'])
  })

  it('П7: «Збери свій набір» against 2+1 on «Детокс» → 2+1', () => {
    const bundle = d({
      id: 'bundle',
      title: 'Збери свій набір',
      builtin: 'bundle',
      benefit: {
        type: 'bundle',
        defs: [
          {
            slug: 'detox',
            title: 'Детокс-набір',
            tiers: [
              { count: 3, percent: 10 },
              { count: 4, percent: 15 },
            ],
            productIds: [32, 36, 11, 38],
            max: 5,
          },
        ],
        claims: [{ slug: 'detox', products: [32, 36, 11, 38] }],
      },
    })
    const p21 = d({
      id: '2+1',
      scope: scope({ categories: [CAT.detox] }),
      benefit: { type: 'bxgy', buyQty: 2, getQty: 1, getPercent: 100, maxUses: 0 },
    })
    const lines = [line(P.norm, 1), line(P.chitosan, 1), line(P.macrosorb, 1), line(P.vegNorm, 1)]
    // −15% of 1 536 ₴ = 230,40 → whole hryvnias: 230 ₴
    assert.equal(sum(totals(run(lines, [bundle]))), 153600 - 23000)
    const r = run(lines, [bundle, p21])
    assert.equal(sum(totals(r)), 128700)
    assert.deepEqual(
      r.applied.map((a) => a.id),
      ['2+1'],
    )
  })

  it('П8: −15% on «Краса» with an exclusion and 1 000 ₴ of eligible goods', () => {
    const beauty = d({
      id: 'beauty',
      code: 'BEAUTY15',
      automatic: false,
      minSubtotal: 100000,
      combines: CODE,
      scopeLabel: 'категорії «Краса»',
      scope: scope({ categories: [CAT.krasa], excludeProducts: [P.collagen.product] }),
      benefit: { type: 'percent', percent: 15 },
    })
    const r = run(
      [line(P.nightAlgae, 1), line(P.dayAlgae, 1), line(P.collagen, 1), line(P.macrosorb, 1)],
      [beauty],
      'beauty',
    )
    assert.deepEqual(per(r), [9900, 9000, 0, 0])
    assert.equal(sum(totals(r)), 268700)
    const less = run([line(P.nightAlgae, 1), line(P.collagen, 1)], [beauty], 'beauty')
    assert.equal(less.code?.ok, false)
    assert.equal(
      less.code?.message?.replace(/\s/g, ' '),
      'Код BEAUTY15 діє від 1 000 ₴ на товари категорії «Краса» — додайте ще 341 ₴.',
    )
  })

  it('П9: a partial refund of a discounted line takes its share of the stored total', () => {
    const order = {
      lines: [
        { price: 20900, quantity: 2, total: 35414 },
        { price: 132900, quantity: 1, total: 125106 },
      ],
      totals: {},
    }
    const v = lineValues(order as never)
    assert.deepEqual(v, [35414, 125106])
    assert.equal(Math.round((v[0] * 1) / 2), 17707)
  })

  it('П10: «first order» and limits are checked on the server (engine accepts the candidate it is given)', () => {
    const first = d({
      id: 'first',
      code: 'PERSHE10',
      automatic: false,
      appliesToOrder: true,
      combines: CODE,
      benefit: { type: 'percent', percent: 10 },
    })
    const r = run([line(P.omega, 1)], [first], 'first')
    assert.equal(sum(totals(r)), 55700)
  })

  it('П11: a fixed −300 ₴ on «Для дому» without sale items is capped by what is eligible', () => {
    const home = d({
      id: 'home',
      code: 'HOME300',
      automatic: false,
      combines: CODE,
      scope: scope({ categories: [CAT.home], skipSale: true }),
      benefit: { type: 'fixedPerOrder', amount: 30000 },
    })
    const r = run([line(P.dishes, 1), line(P.stains, 1, true)], [home], 'home')
    assert.deepEqual(per(r), [16900, 0])
    assert.deepEqual(totals(r), [0, 20900])
  })
})

describe('Rules', () => {
  it('a code giving nothing: «не діє на товари в кошику»', () => {
    const c = d({
      id: 'c',
      code: 'BIOX5',
      automatic: false,
      scopeLabel: 'бренду Biox',
      scope: scope({ categories: [CAT.biox] }),
      benefit: { type: 'percent', percent: 5 },
    })
    const r = run([line(P.collagen, 1)], [c], 'c')
    assert.deepEqual(r.code, {
      ok: false,
      message: 'Код BIOX5 не діє на товари в кошику. Діє на: бренду Biox.',
    })
  })

  it('a code losing to a better automatic discount is information, not an error', () => {
    const auto = d({
      id: 'auto',
      title: '−20% на Колаген',
      scope: scope({ products: [P.collagen.product] }),
      combines: { product: true, order: false, shipping: true },
      benefit: { type: 'percent', percent: 20 },
    })
    const c = d({
      id: 'c',
      code: 'MINUS5',
      automatic: false,
      appliesToOrder: true,
      combines: CODE,
      benefit: { type: 'percent', percent: 5 },
    })
    const r = run([line(P.collagen, 1)], [auto, c], 'c')
    assert.equal(r.code?.ok, false)
    assert.equal(r.code?.info, true)
    assert.equal(r.code?.message, 'Застосовано вигіднішу знижку: «−20% на Колаген».')
  })

  it('one product discount per unit: two percents on the same units → the bigger', () => {
    const a = d({ id: 'a', benefit: { type: 'percent', percent: 10 } })
    const b = d({ id: 'b', benefit: { type: 'percent', percent: 15 } })
    const r = run([line(P.omega, 2)], [a, b])
    assert.deepEqual(
      r.applied.map((x) => x.id),
      ['b'],
    )
  })

  it('BXGY: uses per order limit and multiples', () => {
    const p21 = d({
      id: '2+1',
      scope: scope({ categories: [CAT.paste] }),
      benefit: { type: 'bxgy', buyQty: 2, getQty: 1, getPercent: 100, maxUses: 1 },
    })
    const r = run([line(P.pasteD3, 6)], [p21])
    assert.equal(r.productDiscount, 28900)
    const hint = run([line(P.pasteD3, 1)], [p21])
    assert.match(hint.hints[0], /: додайте ще 2 товари з акції — і найдешевший безкоштовно$/)
  })

  it('a gift out of stock does nothing; the shop threshold counts after discounts', () => {
    const gift = d({
      id: 'gift',
      minSubtotal: 1,
      benefit: {
        type: 'gift',
        product: 25,
        variant: null,
        price: 28900,
        title: 'Шейкер',
        options: '',
        available: false,
      },
    })
    assert.equal(run([line(P.antiAge, 1)], [gift]).lines.length, 1)
    const c = d({
      id: 'c',
      code: 'C',
      automatic: false,
      appliesToOrder: true,
      combines: CODE,
      benefit: { type: 'percent', percent: 10 },
    })
    const r = run([line(P.collagen, 2)], [c], 'c', 250000)
    assert.equal(r.goods, 239200)
    assert.equal(r.freeShipping, false)
  })

  it('volume and bundle share a cart: set units leave «Більше — вигідніше»', () => {
    const bundle = d({
      id: 'bundle',
      builtin: 'bundle',
      benefit: {
        type: 'bundle',
        defs: [
          {
            slug: 's',
            title: 'Набір',
            tiers: [{ count: 2, percent: 10 }],
            productIds: [6, 5],
            max: 5,
          },
        ],
        claims: [{ slug: 's', products: [6, 5] }],
      },
    })
    const vol = d({
      id: 'volume',
      builtin: 'volume',
      benefit: { type: 'volume', tiers: { 6: [{ quantity: 2, percent: 5 }] } },
    })
    const r = run([line(P.omega, 3), line(P.collagen, 1)], [bundle, vol])
    // Set: Omega 619 + Collagen 1329 −10% = 194.80 → 195 ₴ (whole hryvnias); the other 2 Omega −5% = 61.90 → 62 ₴
    assert.equal(r.productDiscount, 19500 + 6200)
  })
})

describe('Stored split for receipts', () => {
  it('receipt discounts per line = stored discounts + a share of the bonuses, adding up to the payment', () => {
    const order = {
      amount: 150000,
      lines: [
        { price: 20900, quantity: 2, total: 35414 },
        { price: 132900, quantity: 1, total: 125106 },
      ],
      totals: { bonusSpent: 10520, giftCard: 0 },
    }
    const offs = receiptOffs(order as never)
    const paid = order.lines.map((l, i) => l.price * l.quantity - offs[i])
    assert.equal(sum(paid), 150000)
    assert.ok(offs.every((o) => o >= 0))
  })
})

describe('Random carts', () => {
  it('lines always add up and never go below zero', () => {
    let seed = 42
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31
    const prods = Object.values(P)
    for (let run_ = 0; run_ < 1000; run_++) {
      const n = 1 + Math.floor(rnd() * 5)
      const lines = Array.from({ length: n }, () =>
        line(prods[Math.floor(rnd() * prods.length)], 1 + Math.floor(rnd() * 4), rnd() < 0.2),
      )
      const cands: EngineDiscount[] = [
        d({
          id: 'p',
          scope: scope({ categories: [CAT.health] }),
          benefit: { type: 'percent', percent: 1 + Math.floor(rnd() * 40) },
        }),
        d({
          id: 'f',
          automatic: false,
          code: 'F',
          appliesToOrder: true,
          combines: CODE,
          benefit: { type: 'fixedPerOrder', amount: Math.floor(rnd() * 300000) },
        }),
        d({
          id: 'x',
          scope: scope({ categories: [CAT.detox, CAT.paste] }),
          benefit: {
            type: 'bxgy',
            buyQty: 1 + Math.floor(rnd() * 2),
            getQty: 1,
            getPercent: 50 + Math.floor(rnd() * 51),
            maxUses: 0,
          },
        }),
        d({ id: 'n', benefit: { type: 'nthItem', nth: 2, percent: 30 } }),
        volume(prods[Math.floor(rnd() * prods.length)].product),
      ]
      const r = run(lines, cands, 'f')
      const gross = sum(lines.map((l) => l.price * l.quantity))
      const real = r.lines.filter((l) => !l.gift)
      assert.ok(real.every((l) => l.total >= 0))
      assert.equal(sum(real.map((l) => l.total)), gross - r.discountTotal)
      assert.equal(sum(r.applied.map((a) => a.amount)), r.discountTotal)
    }
  })
})

// ── «Зробити подарунком»: what the server keeps of a set's gift from the request body ──
describe('bundle claims from the browser (lib/bundles cleanClaims)', () => {
  it('keeps the packaging id and a cleaned card text, drops the rest', () => {
    const [c] = cleanClaims([
      {
        slug: 'detox',
        products: [1, '2', 'x'],
        gift: { wrap: '66', card: '  Привіт\u0000!\n\n\nЛюблю  ', price: 0 },
        extra: 1,
      },
    ])
    assert.deepEqual(c, {
      slug: 'detox',
      products: [1, 2],
      gift: { wrap: 66, card: 'Привіт!\nЛюблю' },
    })
  })
  it('a gift without packaging or text stays a gift; bad packaging ids are dropped', () => {
    assert.deepEqual(
      cleanClaims([{ slug: 's', products: [], gift: { wrap: -3, card: 5 } }])[0].gift,
      {},
    )
    assert.equal(cleanClaims([{ slug: 's', products: [] }])[0].gift, undefined)
  })
  it('cuts the card at CARD_MAX and to five lines, and at most 10 claims', () => {
    assert.equal(cleanCard('я'.repeat(500)).length, CARD_MAX)
    assert.equal(cleanCard('1\n2\n3\n4\n5\n6\n7').split('\n').length, 5)
    assert.equal(
      cleanClaims(Array.from({ length: 15 }, () => ({ slug: 's', products: [] }))).length,
      10,
    )
  })
})

// ── «Збери свій набір» with repeats and variants (lib/bundles claimItems in the engine) ──
describe('bundle sets: the same product twice, variants', () => {
  const set = (repeat: number | undefined, products: number[], variants?: (number | null)[]) =>
    d({
      id: 'bundle',
      builtin: 'bundle',
      benefit: {
        type: 'bundle',
        defs: [
          {
            slug: 's',
            title: 'Набір',
            tiers: [{ count: 3, percent: 10 }],
            productIds: [6, 5, 25],
            max: 4,
            repeat,
          },
        ],
        claims: [{ slug: 's', products, variants }],
      },
    })
  const shaker = (variant: number, price = 50000): EngineLine => ({
    product: 25,
    variant,
    price,
    quantity: 1,
    categories: [],
    onSale: false,
  })

  it('repeat 1: a product twice counts once (2 different < 3 → nothing)', () => {
    const r = run([line(P.omega, 2), line(P.collagen, 1)], [set(1, [6, 6, 5])])
    assert.equal(r.productDiscount, 0)
  })
  it('repeat 2: two Omega + Collagen make the 3-unit tier', () => {
    const r = run([line(P.omega, 2), line(P.collagen, 1)], [set(2, [6, 6, 5])])
    // 619 + 619 + 1329 = 2567 −10% = 256.70 → 257 ₴
    assert.equal(r.productDiscount, 25700)
    assert.equal(r.sets[0].lines.length, 3)
  })
  it('repeat 2 needs the units in the cart: one Omega line of 1 gives one unit', () => {
    const r = run([line(P.omega, 1), line(P.collagen, 1)], [set(2, [6, 6, 5])])
    assert.equal(r.productDiscount, 0)
  })
  it('variants: each unit takes its own variant line; a missing variant drops out', () => {
    const lines = [shaker(101), shaker(102, 52000), line(P.omega, 1)]
    const ok = run(lines, [set(1, [25, 25, 6], [101, 102, null])])
    // 500 + 520 + 619 = 1639 −10% = 163.90 → 164 ₴
    assert.equal(ok.productDiscount, 16400)
    const missing = run(lines, [set(1, [25, 25, 6], [101, 103, null])])
    assert.equal(missing.productDiscount, 0)
  })
  it('a set at the last tier brings the builder gift at 1 ₴, one per set; below it, none', () => {
    const withGift = (products: number[], available = true) =>
      d({
        id: 'bundle',
        builtin: 'bundle',
        benefit: {
          type: 'bundle',
          defs: [
            {
              slug: 's',
              title: 'Набір',
              tiers: [
                { count: 2, percent: 5 },
                { count: 3, percent: 10 },
              ],
              productIds: [6, 5, 3],
              max: 4,
              gift: { product: 25, price: 28900, title: 'Шейкер', available },
            },
          ],
          claims: [{ slug: 's', products }],
        },
      })
    const full = run(
      [line(P.omega, 1), line(P.collagen, 1), line(P.antiAge, 1)],
      [withGift([6, 5, 3])],
    )
    const g = full.lines.filter((l) => l.gift)
    assert.equal(g.length, 1)
    assert.equal(g[0].product, 25)
    assert.equal(g[0].total, 100)
    const two = run([line(P.omega, 1), line(P.collagen, 1)], [withGift([6, 5])])
    assert.equal(two.lines.filter((l) => l.gift).length, 0)
    const sold = run(
      [line(P.omega, 1), line(P.collagen, 1), line(P.antiAge, 1)],
      [withGift([6, 5, 3], false)],
    )
    assert.equal(sold.lines.filter((l) => l.gift).length, 0)
  })
  it('cleanClaims keeps products and variants paired', () => {
    const [c] = cleanClaims([{ slug: 's', products: [25, 'x', 6], variants: [101, 7, null] }])
    assert.deepEqual(c, { slug: 's', products: [25, 6], variants: [101, null] })
  })
})
