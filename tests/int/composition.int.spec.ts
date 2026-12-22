// @vitest-environment node
// Integration test (vitest, `pnpm test:int`): an order's goods as groups (lib/orders/composition) — new orders with the
// set on each line (two sets, a gift set's packaging and card, a subscription line, a 1 ₴ gift, a promo code) and an
// older order grouped by its «bundle» discount with the packaging read from the gift note. No database.
import { describe, expect, it } from 'vitest'

import { orderComposition, subSummary } from '@/lib/orders/composition'

const line = (title: string, price: number, extra: Record<string, unknown> = {}) => ({
  title,
  price,
  quantity: 1,
  slug: title,
  image: null,
  ...extra,
})
const bundle = (amount: number) => ({ id: 'bundle', title: 'x', class: 'product', amount })

describe('order composition', () => {
  it('a gift set keeps its card when its first line went to «Підписка»', () => {
    const set = { key: 0, title: 'Детокс', percent: 0 }
    const c = orderComposition({
      lines: [
        line('A', 10000, {
          discounts: [{ id: 'subscription', title: 'Підписка', amount: 500 }],
          set: { ...set, card: 'Вітаю' },
        }),
        line('B', 20000, { set }),
      ],
      totals: {},
      contact: {},
    } as never)
    expect(c.groups.find((g) => g.kind === 'set')?.card).toBe('Вітаю')
  })
  it('new orders: one card per set, the rest after, discounts once', () => {
    const c = orderComposition({
      lines: [
        line('A', 10000, {
          discounts: [bundle(1000)],
          set: { key: 0, title: 'Детокс', percent: 10 },
        }),
        line('B', 20000, {
          discounts: [bundle(2000)],
          set: { key: 0, title: 'Детокс', percent: 10, card: 'Вітаю' },
        }),
        line('C', 30000, {
          discounts: [bundle(3000)],
          set: { key: 1, title: 'Комплект «Купують разом»', percent: 10 },
        }),
        line('D', 30000, {
          discounts: [bundle(3000)],
          set: { key: 1, title: 'Комплект «Купують разом»', percent: 10 },
        }),
        line('Пакет', 3500, { set: { key: 0, title: 'Детокс', wrap: true } }),
        line('E', 12960, {
          quantity: 3,
          discounts: [{ id: 'subscription', title: 'Підписка', amount: 2590 }],
        }),
        line('Шейкер', 28900, {
          gift: true,
          total: 100,
          discounts: [{ id: 'd12', title: 'Шейкер у подарунок', amount: 28800 }],
        }),
      ],
      totals: {
        applied: [
          { id: 'bundle', title: 'Детокс, Комплект', amount: 9000, builtin: 'bundle' },
          { id: 'subscription', title: 'Підписка', amount: 2590, builtin: 'subscription' },
          { id: 'd12', title: 'Шейкер у подарунок', amount: 28800 },
          { id: 'd3', code: 'SALE', title: 'x', amount: 500 },
        ],
      },
      contact: {},
    } as never)
    expect(c.groups.map((g) => [g.kind, g.title, g.saving, g.lines.length])).toEqual([
      ['subscription', 'Підписка', 2590, 1],
      ['set', 'Набір «Детокс»', 3000, 2],
      ['set', 'Комплект «Купують разом»', 6000, 2],
      ['items', 'Інші товари', 0, 1],
    ])
    expect(c.groups[1].wrap?.title).toBe('Пакет')
    expect(c.groups[1].card).toBe('Вітаю')
    // the subscription group says «Підписка»: no pill repeating it; the price after the discount
    const sub = c.groups[0].lines[0]
    expect(sub.badges).toEqual([])
    expect(sub.final).toBe(12960 * 3 - 2590)
    const gift = c.groups[3].lines[0]
    expect(gift.badges).toEqual([{ label: 'Подарунок', tone: 'gift' }])
    expect(gift.final).toBe(100)
    // set lines keep their price: the set card shows the saving
    expect(c.groups[1].lines[0].final).toBe(10000)
    expect(c.rows).toEqual([
      { label: 'Набір «Детокс»', amount: 3000 },
      { label: 'Комплект «Купують разом»', amount: 6000 },
      { label: 'Підписка', amount: 2590 },
      { label: 'Шейкер у подарунок', amount: 28800 },
      { label: 'Промокод SALE', amount: 500 },
    ])
    expect(c.count).toBe(9)
  })

  it('older orders: lines with a set discount as one card, packaging from the gift note', () => {
    const c = orderComposition({
      lines: [
        line('A', 10000, { discounts: [bundle(1000)] }),
        line('Пакет', 3500),
        line('B', 5000),
      ],
      totals: {
        bundleNote: 'Детокс',
        applied: [{ id: 'bundle', title: 'Детокс', amount: 1000, builtin: 'bundle' }],
      },
      contact: { giftNote: '🎁 Детокс\nпакування: Пакет\nлистівка: «Привіт»' },
    } as never)
    expect(c.groups[0]).toMatchObject({
      kind: 'set',
      title: 'Набір «Детокс»',
      saving: 1000,
      card: 'Привіт',
    })
    expect(c.groups[0].wrap?.title).toBe('Пакет')
    expect(c.groups[1].lines.map((l) => l.title)).toEqual(['B'])
    expect(c.rows).toEqual([{ label: 'Набір «Детокс»', amount: 1000 }])
  })

  it('a subscription line out of an old set card (order №1006): its set share stays in the set saving', () => {
    const c = orderComposition(
      {
        lines: [
          line('A', 10000, { product: 1, discounts: [bundle(1000)] }),
          line('Колаген', 12960, {
            product: 2,
            quantity: 3,
            discounts: [bundle(1000), { id: 'subscription', title: 'Підписка', amount: 2590 }],
          }),
        ],
        totals: { bundleNote: 'Детокс' },
        contact: {},
      } as never,
      { subs: [{ id: 5, days: 30, status: 'cancelled', items: [{ product: 2, variant: null }] }] },
    )
    expect(c.groups.map((g) => [g.kind, g.saving, g.lines.map((l) => l.title)])).toEqual([
      ['subscription', 2590, ['Колаген']],
      ['set', 2000, ['A']],
    ])
    // the subscription line shows its own discount only (the set share stays in the set card, no kopeck split)
    expect(c.groups[0].lines[0].final).toBe(12960 * 3 - 2590)
    expect(c.groups[0].lines[0].badges).toEqual([])
    expect(c.rows[0]).toEqual({ label: 'Набір «Детокс»', amount: 2000 })
    const sum = subSummary(c.groups[0])
    expect(sum.title).toBe('Підписка · кожні 30 днів')
    expect(sum.status).toBe('Скасована')
    expect(sum.note).toMatch(/разовою покупкою/)
  })

  it('a plain order is one list titled «Товари»', () => {
    const c = orderComposition({ lines: [line('A', 100)], totals: {}, contact: {} } as never)
    expect(c.groups).toHaveLength(1)
    expect(c.groups[0].title).toBe('Товари')
  })
})
