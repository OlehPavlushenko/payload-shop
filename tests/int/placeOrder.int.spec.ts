// @vitest-environment node
// Integration test (vitest, `pnpm test:int`): the pieces of placing an order — lines priced from the database and
// checked against stock (linesFromDb, with the pieces an edited order holds: heldBy), the engine's split onto the
// lines with a gift line on stock (splitDiscounts), set claims and gift packaging (tagSets), the form cut to known
// fields (cleanForm), the gift-set note (giftNoteOf), discount uses (countUses), the order number on a clash
// (createWithNumber), the card sum (awaitsPrepay / cardDue) and the WayForPay lines (cardPayment). A fake Payload (in-memory tables); no database.
import { describe, expect, it } from 'vitest'
import type { Payload } from 'payload'

import {
  giftNoteOf,
  heldBy,
  tagSets,
  type OrderLine,
  type StockLine,
} from '@/lib/checkout/orderLines'
import { linesFromDb, splitDiscounts } from '@/lib/checkout/orderLines.server'
import { cleanForm, countUses, createWithNumber } from '@/lib/checkout/orderCreate.server'
import { awaitsPrepay, cardDue, cardPayment, thankYouPath } from '@/lib/checkout/orderPay.server'
import type { Order } from '@/payload-types'

type Row = Record<string, unknown> & { id: number }

/** A Payload with in-memory products / variants / orders: find by `id in`, findByID, create with a unique number. */
function fakePayload(tables: Record<string, Row[]>, opts: { clashes?: number } = {}) {
  let clashes = opts.clashes ?? 0
  return {
    find: async ({
      collection,
      where,
    }: {
      collection: string
      where?: { id?: { in: number[] } }
    }) => {
      const rows = tables[collection] ?? []
      const ids = where?.id?.in
      const docs = ids ? rows.filter((r) => ids.includes(r.id)) : rows
      return {
        docs:
          collection === 'orders'
            ? [...docs].sort((a, b) => Number(b.orderNumber) - Number(a.orderNumber))
            : docs,
      }
    },
    findByID: async ({ collection, id }: { collection: string; id: number }) => {
      const row = (tables[collection] ?? []).find((r) => r.id === id)
      if (!row) throw new Error('not found')
      return row
    },
    create: async ({ data }: { data: Row }) => {
      if (clashes > 0) {
        clashes--
        throw new Error('UNIQUE constraint failed: orders.order_number')
      }
      const row = { ...data, id: (tables.orders?.length ?? 0) + 1 }
      ;(tables.orders ??= []).push(row)
      return row
    },
  } as unknown as Payload
}

const photo = { id: 9, url: '/media/a.jpg' }
const catalogue = () => ({
  products: [
    {
      id: 1,
      title: 'Хлорофіл',
      slug: 'chlorophyll',
      _status: 'published',
      priceInUAH: 50000,
      inventory: 3,
      gallery: [{ image: photo }],
    },
    {
      id: 2,
      title: 'Колаген',
      slug: 'collagen',
      _status: 'published',
      enableVariants: true,
      priceInUAH: 0,
      inventory: 0,
    },
    { id: 3, title: 'Чернетка', slug: 'draft', _status: 'draft', priceInUAH: 1000, inventory: 5 },
    { id: 4, title: 'Без ціни', slug: 'free', _status: 'published', priceInUAH: 0, inventory: 5 },
    {
      id: 5,
      title: 'Пакування',
      slug: 'wrap',
      _status: 'published',
      priceInUAH: 3000,
      inventory: 1,
    },
  ] as Row[],
  variants: [
    { id: 21, product: 2, priceInUAH: 70000, inventory: 1, options: [{ label: '300 г' }] },
    { id: 22, product: 1, priceInUAH: 100, inventory: 9, options: [] },
  ] as Row[],
})

describe('linesFromDb', () => {
  it('prices lines from the database and lists the stock to take', async () => {
    const r = await linesFromDb(fakePayload(catalogue()), [
      { product: 1, quantity: 2 },
      { product: 2, variant: 21, quantity: 1 },
    ])
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.lines).toEqual([
      {
        product: 1,
        variant: null,
        title: 'Хлорофіл',
        options: '',
        slug: 'chlorophyll',
        image: '/media/a.jpg',
        price: 50000,
        quantity: 2,
      },
      {
        product: 2,
        variant: 21,
        title: 'Колаген',
        options: '300 г',
        slug: 'collagen',
        image: null,
        price: 70000,
        quantity: 1,
      },
    ])
    expect(r.stock).toEqual([
      { collection: 'products', id: 1, qty: 2 },
      { collection: 'variants', id: 21, qty: 1 },
    ])
  })

  it('refuses drafts, missing variants, another product’s variant and no price', async () => {
    const p = fakePayload(catalogue())
    expect(await linesFromDb(p, [{ product: 3, quantity: 1 }])).toMatchObject({
      ok: false,
      status: 409,
    })
    expect(await linesFromDb(p, [{ product: 2, quantity: 1 }])).toMatchObject({
      message: 'Оберіть варіант для «Колаген».',
    })
    expect(await linesFromDb(p, [{ product: 1, variant: 22, quantity: 1 }])).toMatchObject({
      message: 'Кошик змінився. Оновіть сторінку.',
    })
    expect(await linesFromDb(p, [{ product: 4, quantity: 1 }])).toMatchObject({
      message: '«Без ціни» зараз без ціни. Напишіть нам.',
    })
  })

  it('counts repeated lines against stock, plus what an edited order holds', async () => {
    const p = fakePayload(catalogue())
    expect(
      await linesFromDb(p, [
        { product: 1, quantity: 2 },
        { product: 1, quantity: 2 },
      ]),
    ).toMatchObject({
      message: '«Хлорофіл»: у наявності лише 3 шт.',
    })
    expect(await linesFromDb(p, [{ product: 2, variant: 21, quantity: 2 }])).toMatchObject({
      ok: false,
    })
    const held = heldBy({
      lines: [
        { product: 2, variant: 21, quantity: 1 },
        { product: 1, variant: null, quantity: 1 },
      ],
    } as Pick<Order, 'lines'>)
    expect([...held]).toEqual([
      ['variants/21', 1],
      ['products/1', 1],
    ])
    expect(await linesFromDb(p, [{ product: 2, variant: 21, quantity: 2 }], held)).toMatchObject({
      ok: true,
    })
  })

  it('says a product ran out', async () => {
    const t = catalogue()
    t.products[0].inventory = 0
    expect(await linesFromDb(fakePayload(t), [{ product: 1, quantity: 1 }])).toMatchObject({
      message: '«Хлорофіл» закінчився.',
    })
  })
})

const line = (product: number, price: number, quantity = 1): OrderLine => ({
  product,
  variant: null,
  title: `T${product}`,
  options: '',
  slug: '',
  image: null,
  price,
  quantity,
})

describe('splitDiscounts', () => {
  it('puts the split on the lines, marks sets and adds a gift line on stock while one is left', async () => {
    const lines = [line(1, 50000), line(5, 3000)]
    const stock: StockLine[] = [{ collection: 'products', id: 1, qty: 1 }]
    const r = {
      lines: [
        { product: 1, variant: null, discounts: [{ amount: 5000 }], total: 45000 },
        { product: 5, variant: null, discounts: [], total: 3000 },
        {
          product: 5,
          variant: null,
          gift: true,
          title: 'Подарунок: пакування',
          price: 100,
          discounts: [],
          total: 100,
        },
      ],
      sets: [{ claim: 0, title: 'Набір', percent: 10, lines: [{ index: 0 }] }],
    }
    await splitDiscounts(fakePayload(catalogue()), lines, stock, r as never)
    expect(lines[0]).toMatchObject({ total: 45000, set: { key: 0, title: 'Набір', percent: 10 } })
    expect(lines[1].set).toBeUndefined()
    expect(lines[2]).toMatchObject({
      product: 5,
      gift: true,
      price: 100,
      quantity: 1,
      slug: 'wrap',
      title: 'Подарунок: пакування',
    })
    expect(stock).toEqual([
      { collection: 'products', id: 1, qty: 1 },
      { collection: 'products', id: 5, qty: 1 },
    ])
  })

  it('a line in a discounted set and in a plain one keeps the discounted set, so an edit keeps the discount', async () => {
    const lines = [line(1, 50000), line(2, 50000), line(3, 50000)]
    const free = { discounts: [], total: 50000 }
    const r = {
      lines: [1, 2, 3].map((product) => ({ product, variant: null, ...free })),
      sets: [
        { claim: 1, title: 'Купують разом', percent: 3, lines: [{ index: 0 }, { index: 1 }] },
        { claim: 0, title: 'Детокс', percent: 0, lines: [{ index: 0 }, { index: 2 }] },
      ],
    }
    await splitDiscounts(fakePayload(catalogue()), lines, [], r as never)
    expect(lines.map((l) => l.set?.key)).toEqual([1, 1, 0])
    tagSets(lines, [
      { slug: 'detox', products: [1, 3] },
      { slug: 'together-1', products: [1, 2] },
    ])
    expect(lines[0].set?.claim).toEqual({ slug: 'together-1', products: [1, 2] })
    expect(lines[2].set?.claim).toEqual({ slug: 'detox', products: [1, 3] })
  })

  it('gives the gift without taking stock below zero', async () => {
    const lines = [line(5, 3000)]
    const stock: StockLine[] = [{ collection: 'products', id: 5, qty: 1 }]
    const r = {
      lines: [
        { product: 5, variant: null, discounts: [], total: 3000 },
        { product: 5, variant: null, gift: true, price: 100, discounts: [], total: 100 },
      ],
      sets: [],
    }
    await splitDiscounts(fakePayload(catalogue()), lines, stock, r as never)
    expect(lines).toHaveLength(2)
    expect(stock).toHaveLength(1)
  })
})

describe('tagSets', () => {
  it('keeps both claims when the same set was put together twice', () => {
    const lines = [1, 2].map((p) => ({
      ...line(p, 100),
      set: { key: 0, title: 'Город', percent: 7 },
    }))
    const claim = { slug: 'garden', products: [1, 2] }
    tagSets(lines, [claim, claim, { slug: 'garden', products: [9] }], [{ claim: 0 }, { claim: 1 }])
    expect(lines[0].set).toMatchObject({ claim, also: [claim] })
  })
  it('keeps the claim on the set’s first line and joins the packaging and card to a gift set', () => {
    const lines = [line(1, 1), line(2, 1), line(5, 1)]
    lines[0].set = { key: 0, title: 'Набір' }
    lines[1].set = { key: 0, title: 'Набір' }
    tagSets(lines, [
      { slug: 'box', products: [1, 2], gift: { wrap: 5, card: 'З любов’ю' } },
    ] as never)
    expect(lines[0].set).toMatchObject({
      claim: { slug: 'box', products: [1, 2] },
      card: 'З любов’ю',
    })
    expect(lines[1].set?.claim).toBeUndefined()
    expect(lines[2].set).toEqual({ key: 0, title: 'Набір', wrap: true })
  })
})

describe('cleanForm', () => {
  it('cuts the form to known fields and sizes', () => {
    const f = cleanForm({
      fullName: '  Олена   Петренко ',
      email: ' Olena@Example.TEST ',
      carrier: 'dhl' as never,
      payment: 'crypto' as never,
      zip: '0123456',
      comment: 'x'.repeat(2000),
    })
    expect(f).toMatchObject({
      fullName: 'Олена Петренко',
      email: 'olena@example.test',
      carrier: 'np',
      payment: 'card',
      zip: '01234',
    })
    expect(f.comment).toHaveLength(1000)
    expect(cleanForm(undefined).method).toBe('warehouse')
  })
})

describe('createWithNumber', () => {
  it('takes the next number from 1001 and the one after on a clash', async () => {
    const tables: Record<string, Row[]> = { orders: [] }
    const first = await createWithNumber(
      fakePayload(tables),
      (orderNumber) => ({ orderNumber }) as never,
    )
    expect(first?.orderNumber).toBe(1001)
    const second = await createWithNumber(
      fakePayload(tables, { clashes: 1 }),
      (orderNumber) => ({ orderNumber }) as never,
    )
    expect(second?.orderNumber).toBe(1003)
    expect(
      await createWithNumber(
        fakePayload(tables, { clashes: 5 }),
        (n) => ({ orderNumber: n }) as never,
      ),
    ).toBeNull()
  })
})

describe('card payment', () => {
  const order = (o: Partial<Order>) =>
    ({
      orderNumber: 1005,
      accessToken: 'tok',
      status: 'processing',
      contact: { fullName: 'Олена Петренко', phone: '+38 (067) 123 45 67' },
      ...o,
    }) as Order

  it('pays the prepayment of a cash order, else the whole sum', () => {
    const cod = order({
      amount: 90000,
      payment: { type: 'cod', prepay: 20000 } as Order['payment'],
    })
    expect(awaitsPrepay(cod)).toBe(true)
    expect(cardDue(cod)).toBe(20000)
    expect(cardDue({ ...cod, payment: { ...cod.payment!, prepaid: 20000 } })).toBe(90000)
    expect(awaitsPrepay({ ...cod, status: 'cancelled' })).toBe(false)
    expect(thankYouPath(cod)).toBe('/checkout/thank-you?order=1005&t=tok')
  })

  it('sends each line at its price after discounts when it adds up, else one line', () => {
    const lines = [
      { ...line(1, 50000, 2), title: 'Хлорофіл', total: 90000 },
      { ...line(5, 3000), title: 'Пакування', options: 'крафт', total: 3000 },
    ]
    const exact = cardPayment(
      order({ amount: 93000, lines, payment: { type: 'card' } as Order['payment'] }),
      'https://shop.test',
    )
    const f = exact.fields as unknown as Record<string, unknown>
    expect(f['productName[]']).toEqual(['Хлорофіл', 'Пакування (крафт)'])
    expect(f['productPrice[]']).toEqual(['450', '30'])
    expect(f.amount).toBe('930')
    const bonus = cardPayment(
      order({ amount: 92000, lines, payment: { type: 'card' } as Order['payment'] }),
      'https://shop.test',
    )
    expect((bonus.fields as unknown as Record<string, unknown>)['productName[]']).toEqual([
      'Замовлення №1005',
    ])
    const pre = cardPayment(
      order({ amount: 93000, lines, payment: { type: 'cod', prepay: 20000 } as Order['payment'] }),
      'https://shop.test',
    )
    expect((pre.fields as unknown as Record<string, unknown>)['productName[]']).toEqual([
      'Передоплата за замовлення №1005',
    ])
  })
})

describe('giftNoteOf', () => {
  it('names a gift set, its packaging and card for the manager', () => {
    const lines = [line(1, 1), { ...line(5, 1), title: 'Крафт-коробка' }]
    const claims = [
      { slug: 'box', products: [1], gift: { wrap: 5, card: 'Вітаю' } },
      { slug: 'plain', products: [2] },
      { slug: 'kit', products: [3], gift: {} },
    ] as never
    expect(
      giftNoteOf(
        lines,
        claims,
        [{ claim: 0, title: 'Ранковий набір' }],
        [{ slug: 'kit', title: 'Кіт' }],
      ),
    ).toBe(
      '🎁 Ранковий набір\nпакування: Крафт-коробка\nлистівка: «Вітаю»\n\n🎁 Кіт\nбез пакування\nбез листівки',
    )
    expect(giftNoteOf(lines, [], [], [])).toBe('')
  })
})

describe('countUses', () => {
  it('counts a one-off code with its order and each applied discount once', async () => {
    const tables: Record<string, Row[]> = {
      'discount-codes': [{ id: 7, code: 'ONE', timesUsed: 0 }],
      discounts: [{ id: 3, code: 'AUTO', timesUsed: 4 }],
    }
    const p = fakePayload(tables) as unknown as Record<string, unknown>
    p.update = async ({ collection, id, data }: { collection: string; id: number; data: Row }) =>
      Object.assign(
        tables[collection].find((r) => r.id === id)!,
        data,
      )
    await countUses(p as unknown as Payload, { uniqueCode: 7, used: [3, 99] }, 1010)
    expect(tables['discount-codes'][0]).toMatchObject({ timesUsed: 1, lastOrder: 1010 })
    expect(tables.discounts[0].timesUsed).toBe(5)
  })
})
