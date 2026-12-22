// «Чат без відповіді» timing (lib/chatRemind.server): minutes of waiting count only in working hours and from the
// opening hour for a message written at night; the first reminder after 15 minutes, then hourly; who is reminded about
// (fakes of Payload and lib/chat.server).
import { describe, expect, it, vi } from 'vitest'

const post = vi.fn(async (_p: unknown, _t: { id: number }) => true)
vi.mock('@/lib/chat.server', () => ({
  chatSettings: async () => ({
    enabled: true,
    from: 0,
    to: 24,
    days: ['0', '1', '2', '3', '4', '5', '6', '7'],
  }),
  postToManagers: (p: unknown, t: { id: number }) => post(p, t),
  waitsForPerson: (t: { waits: boolean }) => t.waits,
}))
vi.mock('@/lib/checkout/drafts.server', () => ({ siteUrl: () => 'https://shop.test' }))

const { waitingMinutes, dueReminder, remindUnansweredChats } =
  await import('@/lib/chatRemind.server')

const hours = { from: 9, to: 20, days: ['1', '2', '3', '4', '5', '6'] }
// 2026-12-15 is a Tuesday; Kyiv is UTC+2 in December
const kyiv = (hhmm: string, day = '2026-12-15') => new Date(`${day}T${hhmm}:00+02:00`)

describe('who is reminded about', () => {
  const run = async () => {
    // Today noon in Kyiv, so the day's opening hour is behind
    vi.useFakeTimers({ now: kyiv('12:00'), toFake: ['Date'] })
    const docs = Array.from({ length: 130 }, (_, i) => ({
      id: i,
      name: 'А',
      contact: 'a@example.test',
      waits: i === 129,
      messages: [{ from: 'buyer', text: 'Є?', at: kyiv('11:00').toISOString() }],
    }))
    const saved: object[] = []
    const payload = {
      find: async ({ page, limit }: { page: number; limit: number }) => ({
        docs: docs.slice((page - 1) * limit, page * limit),
        hasNextPage: page * limit < docs.length,
      }),
      findByID: async ({ id }: { id: number }) => docs[id],
      update: async ({ data }: { data: object }) => saved.push(data),
    } as never
    const r = await remindUnansweredChats(payload)
    vi.useRealTimers()
    return { ...r, saved }
  }
  it('finds the one who waits behind any number of chats the assistant answered', async () => {
    const r = await run()
    expect(r.reminded).toBe(1)
    expect(post.mock.calls.at(-1)![1].id).toBe(129)
    expect(r.saved).toHaveLength(1)
  })
  it('a reminder Telegram refused is not counted as sent', async () => {
    post.mockResolvedValueOnce(false)
    expect(await run()).toMatchObject({ reminded: 0, saved: [] })
  })
})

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
