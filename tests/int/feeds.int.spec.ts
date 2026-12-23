// Integration test (vitest, `pnpm test:int`): barcodes (lib/gtin) and what the feeds and Google Merchant get about a
// product's identity — a barcode when there is one, «no identifier» when not, and never the shop's name as the brand
// where the product page names none. No database.
import { describe, expect, it } from 'vitest'

import type { FeedOffer } from '@/lib/feeds.server'
import { googleFeed, ymlFeed } from '@/lib/feeds/writers'
import { isGtin } from '@/lib/gtin'
import { toInput } from '@/lib/merchant/sync.server'

const offer = (more: Partial<FeedOffer> = {}): FeedOffer => ({
  id: '1',
  groupId: null,
  title: 'Крем',
  shoppingTitle: 'Крем',
  text: 'Текст',
  html: '<p>Текст</p>',
  url: 'https://shop.test/products/krem',
  images: [],
  price: 100,
  oldPrice: null,
  quantity: 1,
  brand: null,
  sku: null,
  gtin: null,
  categoryId: 1,
  categoryPath: [],
  googleCategory: null,
  promCategory: null,
  params: [],
  ...more,
})

describe('isGtin', () => {
  it('takes real barcodes, spaces and all', () => {
    for (const v of ['4006381333931', '4 006381 333931', '96385074', '036000291452'])
      expect(isGtin(v), v).toBe(true)
  })
  it('refuses a typo, a short code and letters', () => {
    for (const v of ['4006381333932', '40063813339', 'ABC', '', '0000000000000', null])
      expect(isGtin(v), String(v)).toBe(false)
  })
})

describe('a product in the feeds', () => {
  it('with a barcode and a brand', () => {
    const o = offer({ gtin: '4006381333931', brand: 'CHOICE' })
    const xml = googleFeed([o])
    expect(xml).toContain('<g:gtin>4006381333931</g:gtin>')
    expect(xml).toContain('<g:brand>CHOICE</g:brand>')
    expect(xml).not.toContain('identifier_exists')
    expect(toInput(o).productAttributes).toMatchObject({
      gtins: ['4006381333931'],
      brand: 'CHOICE',
    })
    expect(toInput(o).productAttributes).not.toHaveProperty('identifierExists')
    const yml = ymlFeed(
      [o],
      [{ id: 1, parentId: null, title: 'Краса', url: '', rozetkaId: null }],
      'prom',
    )
    expect(yml).toContain('<barcode>4006381333931</barcode>')
  })
  it('without them', () => {
    const xml = googleFeed([offer()])
    expect(xml).toContain('<g:identifier_exists>no</g:identifier_exists>')
    expect(xml).not.toContain('<g:brand>')
    expect(toInput(offer()).productAttributes).not.toHaveProperty('brand')
  })
})
