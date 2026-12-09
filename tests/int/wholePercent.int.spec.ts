// Percent discounts are whole hryvnias (lib/discounts/engine wholePercent): «−22 ₴», never «−21,95 ₴», and never more
// than the sum. Vitest.
import { describe, expect, it } from 'vitest'

import { wholePercent } from '@/lib/discounts/engine'

describe('wholePercent', () => {
  it('rounds to whole hryvnias (sums in kopecks)', () => {
    expect(wholePercent(21950, 10)).toBe(2200) // 219,50 ₴ −10% = 21,95 → 22 ₴
    expect(wholePercent(21940, 10)).toBe(2200) // 21,94 → 22 ₴
    expect(wholePercent(21440, 10)).toBe(2100) // 21,44 → 21 ₴
    expect(wholePercent(100000, 15)).toBe(15000)
  })
  it('stays within 0…sum', () => {
    expect(wholePercent(5000, 150)).toBe(5000)
    expect(wholePercent(5000, -5)).toBe(0)
    expect(wholePercent(40, 100)).toBe(40)
  })
})
