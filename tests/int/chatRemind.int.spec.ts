// «Чат без відповіді» timing (lib/chatRemind.server): minutes of waiting count only in working hours and from the
// opening hour for a message written at night; the first reminder after 15 minutes, then hourly. Pure functions.
import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/chat.server', () => ({ chatSettings: vi.fn(), postToManagers: vi.fn() }))
vi.mock('@/lib/checkout/drafts.server', () => ({ siteUrl: () => 'https://shop.test' }))

const { waitingMinutes, dueReminder } = await import('@/lib/chatRemind.server')

const hours = { from: 9, to: 20, days: ['1', '2', '3', '4', '5', '6'] }
// 2026-12-15 is a Tuesday; Kyiv is UTC+2 in December
const kyiv = (hhmm: string, day = '2026-12-15') => new Date(`${day}T${hhmm}:00+02:00`)

describe('chat reminders', () => {
  it('counts a night message from the opening hour', () => {
    const buyerAt = kyiv('23:24', '2026-12-14')
    expect(waitingMinutes(hours, buyerAt, kyiv('08:50'))).toBe(0)
    expect(waitingMinutes(hours, buyerAt, kyiv('09:10'))).toBe(10)
    expect(waitingMinutes(hours, buyerAt, kyiv('09:20'))).toBe(20)
  })

  it('counts a daytime message from when it was written; nothing on a day off', () => {
    expect(waitingMinutes(hours, kyiv('12:00'), kyiv('12:16'))).toBe(16)
    // 2026-12-20 is a Sunday
    expect(waitingMinutes(hours, kyiv('12:00', '2026-12-20'), kyiv('13:00', '2026-12-20'))).toBe(0)
  })

  it('reminds after 15 minutes, once per message an hour', () => {
    const buyerAt = kyiv('12:00')
    expect(dueReminder(14, buyerAt, null, kyiv('12:14'))).toBe(false)
    expect(dueReminder(15, buyerAt, null, kyiv('12:15'))).toBe(true)
    expect(dueReminder(30, buyerAt, kyiv('12:15'), kyiv('12:30'))).toBe(false)
    expect(dueReminder(75, buyerAt, kyiv('12:15'), kyiv('13:15'))).toBe(true)
    // a reminder about an older message doesn't count for a new one
    expect(dueReminder(20, kyiv('14:00'), kyiv('13:50'), kyiv('14:20'))).toBe(true)
  })
})
