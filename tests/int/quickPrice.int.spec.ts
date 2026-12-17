// Price rules of the products list's quick edits (lib/products/quickPrice): typed hryvnias → kopecks, typed stock,
// the percent box, «Змінити ціну на ±%» rounded to whole hryvnias and the old price rule. Vitest.
import { describe, expect, it } from 'vitest'

import {
  changeByPercent,
  oldPriceError,
  parseHryvnias,
  parsePercent,
  parseStock,
} from '@/lib/products/quickPrice'

describe('parseHryvnias', () => {
  it('reads whole and decimal hryvnias into kopecks', () => {
    expect(parseHryvnias('912')).toBe(91200)
    expect(parseHryvnias('912,50')).toBe(91250)
    expect(parseHryvnias('1 250.5')).toBe(125050)
    expect(parseHryvnias('1 250 ₴')).toBe(125000)
  })
  it('refuses empty, zero, letters, three decimals and huge numbers', () => {
    for (const s of ['', '0', '0,00', 'abc', '12,345', '-5', '2000000'])
      expect(parseHryvnias(s)).toBeNull()
  })
})

describe('parseStock', () => {
  it('takes whole numbers from 0', () => {
    expect(parseStock('0')).toBe(0)
    expect(parseStock(' 15 ')).toBe(15)
  })
  it('refuses fractions, negatives and text', () => {
    for (const s of ['', '1.5', '-2', 'шт', '100000']) expect(parseStock(s)).toBeNull()
  })
})

describe('parsePercent', () => {
  it('takes whole percents with a sign or a % mark', () => {
    expect(parsePercent('+10')).toBe(10)
    expect(parsePercent('-15%')).toBe(-15)
    expect(parsePercent(5)).toBe(5)
    expect(parsePercent('−5')).toBe(-5)
  })
  it('refuses 0, fractions and out-of-range values', () => {
    for (const v of ['0', '2.5', '-95', '400', 'x', '']) expect(parsePercent(v)).toBeNull()
  })
})

describe('changeByPercent', () => {
  it('rounds the new price to whole hryvnias', () => {
    expect(changeByPercent(91200, 10)).toBe(100300) // 1003,20 → 1003
    expect(changeByPercent(49900, -15)).toBe(42400) // 424,15 → 424
    expect(changeByPercent(10050, 5)).toBe(10600) // 105,525 → 106
  })
  it('never goes below 1 ₴ and leaves an empty price alone', () => {
    expect(changeByPercent(100, -90)).toBe(100)
    expect(changeByPercent(0, 10)).toBe(0)
  })
})

describe('oldPriceError', () => {
  it('accepts no old price and one above the price', () => {
    expect(oldPriceError(null, 91200)).toBeNull()
    expect(oldPriceError(91201, 91200)).toBeNull()
  })
  it('refuses an old price equal to or below the price', () => {
    expect(oldPriceError(91200, 91200)).toBe('Стара ціна має бути більшою за ціну')
    expect(oldPriceError(50000, 91200)).toBe('Стара ціна має бути більшою за ціну')
  })
})
