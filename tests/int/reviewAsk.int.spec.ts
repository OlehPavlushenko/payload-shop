// «Відгук після отримання» timing (lib/reviewAsk reviewAskState): wait before `afterDays`, ask until 45 days, then
// never; no date = wait. Vitest.
import { describe, expect, it } from 'vitest'

import { ASK_UNTIL_DAYS, REVIEW_REF, reviewAskState } from '@/lib/reviewAsk'

const DAY = 86_400_000
const at = (d: number) => new Date(Date.parse('2026-11-01T10:00:00Z') + d * DAY)

describe('reviewAskState', () => {
  const received = '2026-11-01T10:00:00Z'
  it('waits before afterDays', () => expect(reviewAskState(received, at(11.9), 12)).toBe('wait'))
  it('asks from afterDays', () => expect(reviewAskState(received, at(12), 12)).toBe('ask'))
  it('uses 12 days by default', () =>
    expect(reviewAskState(received, at(11), undefined)).toBe('wait'))
  it('is late past the window', () =>
    expect(reviewAskState(received, at(ASK_UNTIL_DAYS + 1), 12)).toBe('late'))
  it('waits without a date', () => expect(reviewAskState(null, at(30))).toBe('wait'))
  it('reads a signed reference', () =>
    expect('1014.0123456789abcdef'.match(REVIEW_REF)?.[1]).toBe('1014'))
})
