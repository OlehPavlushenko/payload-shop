// «Повернути як було» rules (lib/changeLogRevert planRevert): stock goes back by the change only (later sales stay),
// a row can't be rolled back twice, a field changed again since is refused, a product with variants keeps its price,
// no empty price, the old price must stay above the price. Vitest.
import { describe, expect, it } from 'vitest'

import { planRevert, revertible } from '@/lib/changeLogRevert'

const price = {
  label: 'Ціна',
  from: '189 ₴',
  to: '229 ₴',
  path: 'priceInUAH',
  was: 18900,
  now: 22900,
}
const stock = {
  label: 'Залишок',
  from: '100 шт.',
  to: '50 шт.',
  path: 'inventory',
  was: 100,
  now: 50,
}

describe('planRevert', () => {
  it('puts the price back and the stock back by the change (2 sold since stay sold)', () => {
    const plan = planRevert({
      collection: 'products',
      changes: [price, stock],
      current: { priceInUAH: 22900, inventory: 48 },
    })
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    // a product: keepSoldStock turns inventory = was over inventoryBase = now into current + was − now
    expect(plan.data).toEqual({ priceInUAH: 18900, inventory: 100, inventoryBase: 50 })
    expect(plan.said.join(', ')).toContain('залишок 98 шт.')
  })

  it('a variant gets the merged stock itself', () => {
    const plan = planRevert({
      collection: 'variants',
      changes: [stock],
      current: { inventory: 48 },
    })
    expect(plan.ok && plan.data.inventory).toBe(98)
  })

  it('never goes below zero', () => {
    const plan = planRevert({
      collection: 'variants',
      changes: [{ ...stock, was: 10, now: 20 }],
      current: { inventory: 3 },
    })
    expect(plan.ok && plan.data.inventory).toBe(0)
  })

  it('refuses a row already rolled back (a second click would move the stock again)', () => {
    const at = '2026-12-18T10:00:00.000Z'
    const changes = [
      { ...price, revertedAt: at },
      { ...stock, revertedAt: at },
    ]
    expect(revertible(changes)).toHaveLength(0)
    const plan = planRevert({ collection: 'products', changes, current: { inventory: 98 } })
    expect(plan).toEqual({ ok: false, message: 'Цю зміну вже повернуто.' })
  })

  it('refuses a field changed again after this row', () => {
    const plan = planRevert({
      collection: 'products',
      changes: [price],
      current: { priceInUAH: 15000 },
    })
    expect(plan.ok).toBe(false)
    expect(!plan.ok && plan.message).toMatch(/міняли ще раз/)
  })

  it('a product with variants keeps its price from the variants', () => {
    const plan = planRevert({
      collection: 'products',
      changes: [price],
      current: { priceInUAH: 22900, enableVariants: true },
    })
    expect(!plan.ok && plan.message).toMatch(/у варіантах/)
  })

  it('no empty price', () => {
    const plan = planRevert({
      collection: 'products',
      changes: [{ ...price, was: null }],
      current: { priceInUAH: 22900 },
    })
    expect(plan.ok).toBe(false)
  })

  it('an old price must stay above the price', () => {
    const plan = planRevert({
      collection: 'products',
      changes: [
        {
          label: 'Стара ціна',
          from: '150 ₴',
          to: '—',
          path: 'compareAtPriceInUAH',
          was: 15000,
          now: null,
        },
      ],
      current: { priceInUAH: 18900, compareAtPriceInUAH: null },
    })
    expect(!plan.ok && plan.message).toMatch(/Стара ціна/)
  })

  it('statuses, photos and texts without a path are not rolled back here', () => {
    const plan = planRevert({
      collection: 'products',
      changes: [{ label: 'Статус', from: 'чернетка', to: 'опубліковано' }],
      current: {},
    })
    expect(!plan.ok && plan.message).toMatch(/у самому товарі/)
  })
})
