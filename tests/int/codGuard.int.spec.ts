// Cash on delivery guardrails (lib/checkout/codGuard codVerdict): the limit, refusals, prepayment for new buyers or
// all, risk notes. Vitest.
import { describe, expect, it } from 'vitest'

import { codVerdict } from '@/lib/checkout/codGuard'

const fresh = { received: 0, refused: 0 }
const regular = { received: 3, refused: 0 }

describe('codVerdict', () => {
  it('is off without settings', () => {
    expect(codVerdict(null, 500000, regular)).toEqual({ allowed: true, prepay: 0, risk: [] })
    expect(codVerdict({}, 500000, fresh)).toEqual({
      allowed: true,
      prepay: 0,
      risk: ['Перше замовлення'],
    })
  })
  it('limits the sum', () => {
    const v = codVerdict({ maxAmount: 3000 }, 300100, regular)
    expect(v.allowed).toBe(false)
    expect(v.reason).toContain('3 000 ₴')
    expect(codVerdict({ maxAmount: 3000 }, 300000, regular).allowed).toBe(true)
  })
  it('stops after N refusals without naming them to the buyer', () => {
    const v = codVerdict({ refusals: 2 }, 100000, { received: 1, refused: 2 })
    expect(v.allowed).toBe(false)
    expect(v.reason).not.toMatch(/відмов/)
    expect(v.risk).toContain('2 відмови раніше')
    expect(codVerdict({ refusals: 2 }, 100000, { received: 1, refused: 1 }).allowed).toBe(true)
  })
  it('asks a prepayment from new buyers or everyone', () => {
    expect(codVerdict({ prepay: 150, prepayFor: 'new' }, 100000, fresh).prepay).toBe(15000)
    expect(codVerdict({ prepay: 150, prepayFor: 'new' }, 100000, regular).prepay).toBe(0)
    expect(codVerdict({ prepay: 150, prepayFor: 'all' }, 100000, regular).prepay).toBe(15000)
    // Not when it would cover the whole order
    expect(codVerdict({ prepay: 150, prepayFor: 'all' }, 15000, regular).prepay).toBe(0)
  })
  it('notes big sums', () => {
    expect(codVerdict({ riskFrom: 2000 }, 250000, regular).risk).toEqual(['Сума від 2 000 ₴'])
  })
})
