// Integration test (vitest, `pnpm test:int`): the signs of a sample in «Готовність до продажів» (lib/admin/readiness)
// — a test Checkbox key, a stub legal page, the page behind the offer link. Pure functions, no DB.
import { describe, expect, it } from 'vitest'

import { isStubText, isTestLicense, legalSlug } from '@/lib/admin/readiness'

describe('readiness: what is still a sample', () => {
  it('a test cash register is told by its key', () => {
    expect(isTestLicense('test0123abc')).toBe(true)
    expect(isTestLicense('0123testabc')).toBe(false)
    expect(isTestLicense(undefined)).toBe(false)
  })

  it('a legal page is a stub when empty, short or about a demo shop', () => {
    const real = 'Продавець зобов’язується передати товар покупцю. '.repeat(40)
    expect(isStubText('')).toBe(true)
    expect(isStubText('Ціни вказано в гривнях.')).toBe(true)
    expect(isStubText(`Це демо-магазин: замовлення тестові. ${real}`)).toBe(true)
    expect(isStubText(real)).toBe(false)
  })

  it('the offer link gives the page to check', () => {
    expect(legalSlug(null)).toBe('terms-and-conditions')
    expect(legalSlug('/oferta/?a=1#b')).toBe('oferta')
    expect(legalSlug('https://example.com/oferta')).toBe(null)
  })
})
