// Promo code «is it on now» (lib/discounts/server liveError, docs/DISCOUNTS.md §5.3): off or ended → «уже не діє»,
// not started → «діятиме з <date>», used up → «вичерпано», otherwise null. Pure function; the server's imports mocked.
import { describe, expect, it, vi } from 'vitest'

import type { Discount } from '@/payload-types'

vi.mock('@/lib/bundles.server', () => ({ bundleDefs: vi.fn() }))
vi.mock('@/lib/together.server', () => ({ togetherDefs: vi.fn() }))

const { liveError } = await import('@/lib/discounts/server')

const now = Date.parse('2026-12-21T12:00:00+02:00')
const d = (over: Partial<Discount>) => ({ code: 'SALE10', active: true, ...over }) as Discount

describe('promo code is on now', () => {
  it('an active code without dates or limits works', () => {
    expect(liveError(d({}), now)).toBeNull()
    expect(liveError(d({ usageLimit: 5, timesUsed: 4 }), now)).toBeNull()
    expect(
      liveError(d({ startsAt: '2026-12-01T00:00:00Z', endsAt: '2027-01-01T00:00:00Z' }), now),
    ).toBeNull()
  })

  it('off or ended: «уже не діє»', () => {
    expect(liveError(d({ active: false }), now)).toBe('Промокод SALE10 уже не діє.')
    expect(liveError(d({ endsAt: '2026-12-20T00:00:00Z' }), now)).toBe(
      'Промокод SALE10 уже не діє.',
    )
  })

  it('not started yet: the start date in Ukrainian', () => {
    expect(liveError(d({ startsAt: '2026-12-25T10:00:00Z' }), now)).toMatch(
      /^Промокод SALE10 діятиме з .*25.*\.$/,
    )
  })

  it('used up: «вичерпано»', () => {
    expect(liveError(d({ usageLimit: 3, timesUsed: 3 }), now)).toBe('Промокод SALE10 вичерпано.')
  })
})
