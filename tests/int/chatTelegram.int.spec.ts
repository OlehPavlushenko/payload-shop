// The site chat in the managers' Telegram (lib/chat/telegram.server): one card per conversation that is edited, a new
// message only when a person is needed, replies to any of them reaching the thread, «/kb» on the card. Telegram and
// Payload are small in-memory fakes; nothing is sent. Plus the prepayment told to the assistant (codFacts).
import { beforeEach, describe, expect, it, vi } from 'vitest'

const calls: { method: string; body: Record<string, unknown> }[] = []
let msgId = 100
let gone = false
/** Answers given instead of «ok», one per call. */
const refusals: object[] = []
vi.mock('@/lib/notify.server', () => ({
  allowedChats: async (_: unknown, list: unknown) => (Array.isArray(list) ? list : []),
  BOT: () => 'token',
  tg: vi.fn(async (method: string, body: Record<string, unknown>) => {
    calls.push({ method, body })
    const no = refusals.shift()
    if (no) return { ok: false, ...no }
    if (method === 'editMessageText' && gone)
      return { ok: false, description: 'Bad Request: message to edit not found' }
    return { ok: true, result: { message_id: ++msgId } }
  }),
}))
vi.mock('@/lib/checkout/drafts.server', () => ({ siteUrl: () => 'https://shop.test' }))

const { cardHtml, pingManagers, syncCard, waitsForPerson } =
  await import('@/lib/chat/telegram.server')
const { linkChatReplies } = await import('@/lib/chat/managers.server')
const { callMark } = await import('@/lib/chat/kit')
const { changeThread } = await import('@/lib/chat/write.server')
const { codFacts } = await import('@/lib/checkout/codGuard')

type Line = { from: string; text: string; at: string; by?: string; tg?: string }
const AI = 'AI-помічник'
const at = (sec: number) => new Date(Date.now() - 60_000 + sec * 1000).toISOString()
let thread: Record<string, unknown> & { messages: Line[]; tgMessages: Record<string, unknown>[] }
const kb: Record<string, unknown>[] = []
const payload = {
  logger: { warn: vi.fn(), error: vi.fn() },
  findGlobal: async () => ({ notify: { telegram: [{ id: 7, name: 'М' }] } }),
  findByID: async () => structuredClone(thread),
  find: async () => ({ docs: [structuredClone(thread)] }),
  count: async () => ({ totalDocs: 0 }),
  create: async ({ data }: { data: Record<string, unknown> }) => kb.push(data),
  update: async ({ data }: { data: object }) => {
    thread = structuredClone({ ...thread, ...data })
    return thread
  },
} as never
const sent = () => calls.filter((c) => c.method === 'sendMessage')
const say = (l: Line) => (thread.messages = [...thread.messages, l])

beforeEach(() => {
  calls.length = 0
  kb.length = 0
  gone = false
  refusals.length = 0
  thread = {
    id: 1,
    name: 'Альона <b>',
    contact: 'a@example.test',
    status: 'open',
    messages: [{ from: 'buyer', text: 'Чи є доставка?', at: at(0) }],
    tgMessages: [],
  }
})

describe('one card per conversation', () => {
  it('is sent once and then only edited while the assistant answers', async () => {
    await syncCard(payload, 1)
    for (let i = 1; i <= 6; i++) {
      say({ from: 'buyer', text: `Питання ${i}`, at: at(i * 2) })
      say({ from: 'manager', by: AI, text: `Відповідь ${i}`, at: at(i * 2 + 1) })
      await syncCard(payload, 1)
    }
    expect(sent()).toHaveLength(1)
    const last = calls.at(-1)!
    expect(last.method).toBe('editMessageText')
    expect(last.body.message_id).toBe(thread.tgMessages[0].m)
    expect(last.body.text).toContain('Відповідь 6')
    expect(last.body.text).toContain('<blockquote expandable>')
    expect(last.body.text).toContain('Альона &lt;b&gt;')
    expect(waitsForPerson(thread as never)).toBe(false)
  })

  it('fits Telegram with long messages and links the products', () => {
    for (let i = 1; i < 30; i++) say({ from: 'manager', by: AI, text: 'я'.repeat(1200), at: at(i) })
    say({ from: 'manager', by: AI, text: 'Ось [Омега](/products/omega)', at: at(40) })
    const html = cardHtml({ ...thread, page: '/p'.repeat(150), cart: 'к'.repeat(500) } as never)
    expect(html.replace(/<[^>]+>/g, '').length).toBeLessThan(4096)
    expect(html).toContain('<a href="https://shop.test/products/omega">Омега</a>')
    expect(html).toContain('раніше ще повідомлень')
  })

  it('sends a new card when the old one was deleted in Telegram', async () => {
    await syncCard(payload, 1)
    gone = true
    await syncCard(payload, 1)
    gone = false
    await syncCard(payload, 1)
    expect(sent()).toHaveLength(2)
    expect(calls.at(-1)!.body.message_id).toBe(thread.tgMessages[0].m)
  })

  it('edits the first message of a thread from before the cards', async () => {
    thread.tgMessages = [
      { c: 7, m: 55 },
      { c: 7, m: 56 },
    ]
    await syncCard(payload, 1)
    expect(calls).toHaveLength(1)
    expect(calls[0].body.message_id).toBe(55)
  })
})

describe('calling a person', () => {
  it('rings once for lines written in a row, and again after a person has answered', async () => {
    await syncCard(payload, 1)
    say({ from: 'buyer', text: 'Де замовлення?', at: at(5) })
    await pingManagers(payload, 1, false)
    say({ from: 'buyer', text: 'Ау', at: at(6) })
    await pingManagers(payload, 1, false)
    expect(sent()).toHaveLength(2)
    expect(calls.at(-1)!.method).toBe('editMessageText')
    expect(calls.at(-1)!.body.text).toContain('Де замовлення?')
    expect(calls.at(-1)!.body.text).toContain('Ау')
    say({ from: 'manager', by: 'Олег', text: 'Їде', at: new Date(Date.now() + 10).toISOString() })
    say({ from: 'buyer', text: 'Коли?', at: new Date(Date.now() + 20).toISOString() })
    await pingManagers(payload, 1, false)
    expect(sent()).toHaveLength(3)
    expect(sent().at(-1)!.body.text).not.toContain('Ау')
  })

  it('a handed-over question waits for a person though the assistant spoke last', async () => {
    say({ from: 'manager', by: AI, text: 'Передав менеджеру', at: at(3) })
    expect(waitsForPerson(thread as never)).toBe(false)
    await pingManagers(payload, 1, true)
    expect(waitsForPerson(thread as never)).toBe(true)
    expect(sent()[0].body.text).toContain('помічник передав вам')
    expect(cardHtml(thread as never)).toContain('Чекає на вашу відповідь')
  })
})

describe('when Telegram refuses or is slow', () => {
  it('a handed-over question still waits for a person when the call was refused', async () => {
    const now = at(3)
    say({ from: 'manager', by: AI, text: 'Передав менеджеру', at: now })
    thread.tgMessages = callMark([], now) as never
    refusals.push({ description: 'Bad Request: chat not found' })
    await pingManagers(payload, 1, true)
    expect(thread.tgMessages).toHaveLength(1)
    expect(waitsForPerson(thread as never)).toBe(true)
    // The next question the assistant answers itself is not waiting any more
    say({ from: 'buyer', text: 'А ціна?', at: at(10) })
    say({ from: 'manager', by: AI, text: '469 ₴', at: at(11) })
    expect(waitsForPerson(thread as never)).toBe(false)
  })

  it('tries once more after «too many messages»', async () => {
    refusals.push({ description: 'Too Many Requests', parameters: { retry_after: 0.01 } })
    await syncCard(payload, 1, true)
    expect(sent()).toHaveLength(2)
    expect(thread.tgMessages).toHaveLength(1)
  })

  it('a call that already shows the text does not ring again', async () => {
    await pingManagers(payload, 1, false)
    refusals.push({ description: 'Bad Request: message is not modified' })
    await pingManagers(payload, 1, false)
    expect(sent()).toHaveLength(1)
  })

  it('only the card of a new conversation rings', async () => {
    await syncCard(payload, 1, true)
    gone = true
    await syncCard(payload, 1)
    expect(sent().map((c) => c.body.disable_notification)).toEqual([undefined, true])
  })

  it('changes made at the same moment are all kept', async () => {
    const add = (text: string) =>
      changeThread(payload, 1, (t) => ({
        messages: [...(t.messages ?? []), { from: 'buyer', text, at: at(5) }],
      }))
    await Promise.all([syncCard(payload, 1), add('один'), add('два'), syncCard(payload, 1)])
    expect(thread.messages.map((m) => m.text)).toEqual(['Чи є доставка?', 'один', 'два'])
    expect(thread.tgMessages).toHaveLength(1)
    expect(sent()).toHaveLength(1)
  })

  it('fits with many short lines and a long name, and never cuts an emoji in half', () => {
    thread.name = 'Н'.repeat(60)
    for (let i = 1; i < 120; i++) say({ from: 'buyer', text: 'ок', at: at(i) })
    const text = (h: string) => h.replace(/<[^>]+>/g, '')
    expect(text(cardHtml(thread as never)).length).toBeLessThan(4096)
    say({ from: 'buyer', text: `${'я'.repeat(699)}😀😀`, at: at(130) })
    expect(cardHtml(thread as never).isWellFormed()).toBe(true)
  })
})

describe('replies in Telegram', () => {
  const reply = (text: string, to: number, id = 900) => [
    {
      update_id: 1,
      message: {
        message_id: id,
        text,
        chat: { id: 7 },
        from: { first_name: 'Олег' },
        reply_to_message: { message_id: to },
      },
    },
  ]
  it('a reply to the card or to a call reaches the buyer once and shows on the card', async () => {
    await syncCard(payload, 1)
    await pingManagers(payload, 1, false)
    const [card, ping] = thread.tgMessages.map((r) => r.m as number)
    await linkChatReplies(payload, reply('Так, є', card))
    await linkChatReplies(payload, reply('Так, є', card))
    await linkChatReplies(payload, reply('І кур’єр', ping, 901))
    expect(thread.messages.filter((m) => m.from === 'manager').map((m) => m.text)).toEqual([
      'Так, є',
      'І кур’єр',
    ])
    await vi.waitFor(() => expect(calls.at(-1)!.body.text).toContain('Відповідь дано: Олег'))
  })

  it('/kb on the card saves the last answer, or a corrected one', async () => {
    await syncCard(payload, 1)
    say({ from: 'buyer', text: 'Без передоплати?', at: at(5) })
    say({ from: 'manager', by: AI, text: 'Так', at: at(6) })
    const card = thread.tgMessages[0].m as number
    await linkChatReplies(payload, reply('/kb', card))
    await linkChatReplies(payload, reply('/kb Передоплата 150 ₴', card, 902))
    expect(kb.map((k) => [k.question, k.answer])).toEqual([
      ['Без передоплати?', 'Так'],
      ['Без передоплати?', 'Передоплата 150 ₴'],
    ])
  })
})

describe('/kb on a call', () => {
  it('is about the line the call spoke of, though the talk went on', async () => {
    await pingManagers(payload, 1, false)
    const ping = thread.tgMessages[0].m as number
    say({ from: 'manager', by: 'Олег', text: 'Так, є', at: at(5) })
    say({ from: 'buyer', text: 'А знижки?', at: at(6) })
    say({ from: 'manager', by: AI, text: 'Немає', at: at(7) })
    const kbReply = (text: string, id: number) => [
      {
        update_id: 1,
        message: {
          message_id: id,
          text,
          chat: { id: 7 },
          reply_to_message: { message_id: ping },
        },
      },
    ]
    await linkChatReplies(payload, kbReply('/kb', 910))
    await linkChatReplies(payload, kbReply('/kb По всій Україні', 911))
    expect(kb.map((k) => [k.question, k.answer])).toEqual([
      ['Чи є доставка?', 'Так, є'],
      ['Чи є доставка?', 'По всій Україні'],
    ])
  })
})

describe('the prepayment as the assistant knows it', () => {
  it('follows the settings', () => {
    expect(codFacts({ prepay: 150, prepayFor: 'new' })).toMatch(/перше замовлення.*150 ₴/)
    expect(codFacts({ prepay: 150, prepayFor: 'all', maxAmount: 5000 })).toMatch(
      /150 ₴.*до 5 000 ₴/,
    )
    expect(codFacts(null)).toBe('Накладений платіж: без передоплати.')
  })
})
