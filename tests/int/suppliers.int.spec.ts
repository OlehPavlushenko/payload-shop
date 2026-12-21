// @vitest-environment node
// Integration test (vitest, `pnpm test:int`): supplier price lists (lib/suppliers) — reading prices and stock cells,
// CSV with «;» and Ukrainian headers, YML offers, the price rule (markup + rounding) and the plan: match by SKU
// (case and spaces ignored), a price jump beyond the limit held as suspicious, «є в наявності» → the default stock,
// goods gone from the list → 0. Payload is a stub (find by collection), no DB is opened.
import { describe, expect, it } from 'vitest'
import type { Payload } from 'payload'

import { money, parseSupplierFile, stockOf } from '@/lib/suppliers/parse.server'
import { buildPlan, retailPrice, type SupplierDoc } from '@/lib/suppliers/sync.server'

describe('cells', () => {
  it('reads prices written the usual ways', () => {
    expect(money('1 329,00 грн')).toBe(1329)
    expect(money('1.329,50')).toBe(1329.5)
    expect(money('1,329.50')).toBe(1329.5)
    expect(money(249)).toBe(249)
    expect(money('')).toBeNull()
  })
  it('reads stock as a number or a word', () => {
    expect(stockOf('15')).toEqual({ stock: 15, available: true })
    expect(stockOf('>10')).toEqual({ stock: 10, available: true })
    expect(stockOf('є')).toEqual({ stock: null, available: true })
    expect(stockOf('В наявності')).toEqual({ stock: null, available: true })
    expect(stockOf('немає')).toEqual({ stock: null, available: false })
    expect(stockOf('0')).toEqual({ stock: 0, available: false })
  })
})

describe('files', () => {
  it('CSV with «;», a BOM and Ukrainian headers', async () => {
    const csv =
      '﻿Артикул;Найменування;Ціна, грн;Наявність\r\nA-1;Крем;"219,00";15\r\nA-2;Спрей;249;немає\r\n'
    const { format, rows } = await parseSupplierFile(Buffer.from(csv), 'price.csv', 'auto', {})
    expect(format).toBe('csv')
    expect(rows).toEqual([
      {
        sku: 'A-1',
        name: 'Крем',
        price: 219,
        oldPrice: null,
        stock: 15,
        available: true,
        description: null,
        pictures: [],
        vendor: null,
        category: null,
      },
      {
        sku: 'A-2',
        name: 'Спрей',
        price: 249,
        oldPrice: null,
        stock: null,
        available: false,
        description: null,
        pictures: [],
        vendor: null,
        category: null,
      },
    ])
  })
  it('says which headers it saw when the SKU column is missing', async () => {
    await expect(
      parseSupplierFile(Buffer.from('Колонка1;Колонка2\nx;y\n'), 'a.csv', 'auto', {}),
    ).rejects.toThrow(/Колонка1, Колонка2/)
  })
  it('YML offers (Prom / Rozetka tags), with what new products need: category, brand, photos, text', async () => {
    const yml = `<?xml version="1.0"?><yml_catalog><shop><categories><category id="5">Аксесуари</category></categories><offers>
      <offer id="1" available="true"><price>329.00</price><oldprice>399</oldprice><vendorCode>B-1</vendorCode><quantity_in_stock>7</quantity_in_stock><name>Шейкер</name><categoryId>5</categoryId><vendor>Biotech</vendor><picture>https://example.com/a.jpg</picture><picture>not-a-url</picture><description_ua>Для коктейлів</description_ua></offer>
      <offer id="2" available="false"><price>99</price><vendorCode>B-2</vendorCode><name_ua>Кришка</name_ua></offer>
    </offers></shop></yml_catalog>`
    const { format, rows } = await parseSupplierFile(Buffer.from(yml), 'feed', 'auto', {})
    expect(format).toBe('yml')
    expect(rows).toEqual([
      {
        sku: 'B-1',
        name: 'Шейкер',
        price: 329,
        oldPrice: 399,
        stock: 7,
        available: true,
        description: 'Для коктейлів',
        pictures: ['https://example.com/a.jpg'],
        vendor: 'Biotech',
        category: 'Аксесуари',
      },
      {
        sku: 'B-2',
        name: 'Кришка',
        price: 99,
        oldPrice: null,
        stock: null,
        available: false,
        description: null,
        pictures: [],
        vendor: null,
        category: null,
      },
    ])
  })
})

describe('price rule', () => {
  it('rounds the way the record says', () => {
    expect(retailPrice({ priceMode: 'retail', rounding: 'uah' }, 1312.4)).toBe(131200)
    expect(retailPrice({ priceMode: 'markup', markup: 40, rounding: 'nine' }, 450)).toBe(63900)
    expect(retailPrice({ priceMode: 'retail', rounding: 'nine' }, 1319)).toBe(131900)
    expect(retailPrice({ priceMode: 'retail', rounding: 'ten' }, 1312)).toBe(131000)
    expect(retailPrice({ priceMode: 'retail', rounding: 'none' }, 99.99)).toBe(9999)
  })
})

describe('plan', () => {
  const products = [
    { id: 1, title: 'Крем', sku: 'A-1', priceInUAH: 20900, inventory: 100, enableVariants: false },
    { id: 2, title: 'Спрей', sku: 'A-2', priceInUAH: 24900, inventory: 100, enableVariants: false },
    { id: 3, title: 'Бокс', sku: 'A-3', priceInUAH: 248900, inventory: 0, enableVariants: false },
    { id: 4, title: 'Старий', sku: 'A-4', priceInUAH: 10000, inventory: 5, enableVariants: false },
  ]
  const payload = {
    find: async ({ collection }: { collection: string }) => ({
      docs: collection === 'products' ? products : [],
    }),
  } as unknown as Payload
  const supplier = { id: 1, name: 't', missing: 'zero', linked: ['p:4'] } as SupplierDoc

  it('matches, holds big jumps, fills «є» stock and zeroes the missing', async () => {
    const plan = await buildPlan(
      payload,
      supplier,
      [
        { sku: ' a-1 ', name: null, price: 219, oldPrice: null, stock: 15, available: true },
        { sku: 'A-2', name: null, price: 249, oldPrice: null, stock: null, available: false },
        { sku: 'A-3', name: null, price: 990, oldPrice: null, stock: null, available: true },
        { sku: 'NOPE', name: 'Інше', price: 1, oldPrice: null, stock: 1, available: true },
      ],
      'csv',
    )
    const by = Object.fromEntries(plan.changes.map((c) => [c.key, c]))
    expect(by['p:1']).toMatchObject({ newPrice: 21900, newStock: 15, suspicious: false })
    expect(by['p:2']).toMatchObject({ newPrice: null, newStock: 0 })
    expect(by['p:3']).toMatchObject({ newPrice: 99000, newStock: 10, suspicious: true })
    expect(by['p:4']).toMatchObject({ newStock: 0, missing: true })
    expect(plan.notFound).toEqual([{ sku: 'NOPE', name: 'Інше', price: 1 }])
    // The whole plan pinned (written before lib/suppliers/sync.server was split)
    expect(plan).toMatchSnapshot()
  })

  it('markup with «.99» rounding, match by name, variants, new drafts and rows without a price', async () => {
    const withVariants = {
      find: async ({ collection }: { collection: string }) => ({
        docs:
          collection === 'products'
            ? [
                ...products,
                {
                  id: 5,
                  title: 'Шампунь',
                  sku: null,
                  priceInUAH: 30000,
                  inventory: 0,
                  enableVariants: true,
                },
              ]
            : collection === 'variants'
              ? [
                  {
                    id: 51,
                    product: 5,
                    options: [7],
                    sku: 'SH-250',
                    priceInUAH: 30000,
                    inventory: 3,
                    title: '',
                  },
                  {
                    id: 52,
                    product: 5,
                    options: [8],
                    sku: 'SH-500',
                    priceInUAH: null,
                    inventory: 0,
                    title: '',
                  },
                ]
              : collection === 'variantOptions'
                ? [
                    { id: 7, label: '250 мл' },
                    { id: 8, label: '500 мл' },
                  ]
                : collection === 'categories'
                  ? [{ id: 9, title: 'Догляд' }]
                  : [],
      }),
    } as unknown as Payload
    const plan = await buildPlan(
      withVariants,
      {
        id: 2,
        name: 'm',
        priceMode: 'markup',
        markup: 40,
        rounding: 'nine',
        maxJump: 50,
        matchByName: true,
        updatePrice: true,
        updateStock: true,
        stockWhenAvailable: 7,
        missing: 'keep',
        createNew: true,
        linked: ['p:1', 'p:2'],
      } as SupplierDoc,
      [
        { sku: null, name: ' крем ', price: 150, oldPrice: null, stock: 4, available: true },
        { sku: 'sh-250', name: null, price: 230, oldPrice: 260, stock: null, available: true },
        { sku: 'SH-500', name: null, price: 380, oldPrice: null, stock: 0, available: false },
        { sku: 'A-3', name: null, price: null, oldPrice: null, stock: 2, available: true },
        {
          sku: 'NEW-1',
          name: 'Новий бальзам',
          price: 200,
          oldPrice: null,
          stock: 5,
          available: true,
          description: '<p>Бальзам для волосся.</p>',
          pictures: [],
          vendor: 'Бренд',
          category: 'Догляд',
        },
      ],
      'yml',
    )
    expect(plan).toMatchSnapshot()
  })
})
