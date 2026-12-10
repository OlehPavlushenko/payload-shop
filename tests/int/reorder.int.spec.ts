// «Курс закінчується» timing (lib/reorder reorderDue): the first line to run out decides, quantity multiplies the
// days, the reminder goes `leadDays` before the end but never before a week after the order. Vitest.
import { describe, expect, it } from 'vitest'

import { daysWord, reorderDue } from '@/lib/reorder'

const at = '2026-12-01T10:00:00.000Z'
const day = (iso: string) => iso.slice(0, 10)

describe('reorderDue', () => {
  it('is null without pack days', () => {
    expect(reorderDue(at, [{ product: 1, quantity: 2, days: null }])).toBeNull()
  })
  it('counts transit + quantity × days − lead', () => {
    const d = reorderDue(at, [{ product: 1, quantity: 2, days: 15 }], 5)!
    // runs out 2 + 30 = 32 days after the order; reminder 5 days before
    expect(day(d.runOut.toISOString())).toBe('2027-01-02')
    expect(day(d.at.toISOString())).toBe('2026-12-28')
  })
  it('takes the line that ends first', () => {
    const d = reorderDue(at, [
      { product: 1, quantity: 1, days: 30 },
      { product: 2, quantity: 1, days: 15 },
    ])!
    expect(d.line.product).toBe(2)
  })
  it('never earlier than a week after the order', () => {
    const d = reorderDue(at, [{ product: 1, quantity: 1, days: 5 }], 5)!
    expect(day(d.at.toISOString())).toBe('2026-12-08')
  })
})

describe('daysWord', () => {
  it('declines', () => {
    expect(daysWord(1)).toBe('1 день')
    expect(daysWord(3)).toBe('3 дні')
    expect(daysWord(5)).toBe('5 днів')
    expect(daysWord(11)).toBe('11 днів')
    expect(daysWord(22)).toBe('22 дні')
  })
})
