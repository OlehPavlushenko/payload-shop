// Variant SKUs (lib/variantSku): value codes, the product base, clashes inside an option, duplicates; and the ad title
// the product form's «Згенерувати» and the feeds build (lib/shoppingTitle). Plain functions, no database.
import { describe, expect, it } from 'vitest'

import { shoppingTitle } from '@/lib/shoppingTitle'
import {
  duplicateSkus,
  isDuplicateSku,
  optionCodes,
  skuBase,
  suggestSku,
  valueCode,
} from '@/lib/variantSku'

describe('variant SKUs', () => {
  it('codes values: numbers keep a short unit, words are transliterated and cut', () => {
    expect(valueCode('1 місяць')).toBe('1M')
    expect(valueCode('250 мл')).toBe('250ML')
    expect(valueCode('0,5 л')).toBe('05L')
    expect(valueCode('Міні')).toBe('MINI')
    expect(valueCode('Подарункова коробка')).toBe('PODA')
  })

  it('takes the product SKU as the base, else the first two words of its address', () => {
    expect(skuBase('ch-0042', 'anything')).toBe('CH-0042')
    expect(skuBase('', 'start-box-beauty-complex')).toBe('STAR-BOX')
    expect(skuBase(null, '')).toBe('SKU')
  })

  it('gives every value of one option its own code and builds the combination', () => {
    const codes = optionCodes([
      { values: ['1 місяць', '3 місяці'] },
      { values: ['Стандарт', 'Стандартна'] },
    ])
    expect(codes[1].get('Стандарт')).toBe('STAN')
    expect(codes[1].get('Стандартна')).toBe('STAN2')
    expect(suggestSku('START-BOX', codes, ['3 місяці', 'Стандартна'])).toBe('START-BOX-3M-STAN2')
  })

  it('finds a SKU used twice, ignoring case and spaces; empty ones do not count', () => {
    const d = duplicateSkus(['ab-1', ' AB-1 ', 'ab-2', '', ''])
    expect([...d]).toEqual(['AB-1'])
    expect(isDuplicateSku(d, 'Ab-1')).toBe(true)
    expect(isDuplicateSku(d, 'ab-2')).toBe(false)
  })
})

describe('ad title', () => {
  it('puts the brand first once, then what it is and the volume', () => {
    expect(
      shoppingTitle({
        title: 'Anti-Age Code',
        brand: 'CHOICE',
        subtitle: 'Комплекс антиоксидантів. Для енергії',
        volume: '60 капсул',
      }),
    ).toBe('CHOICE Anti-Age Code, комплекс антиоксидантів, 60 капсул')
    expect(shoppingTitle({ title: 'CHOICE Collagen', brand: 'CHOICE' })).toBe('CHOICE Collagen')
  })
})
