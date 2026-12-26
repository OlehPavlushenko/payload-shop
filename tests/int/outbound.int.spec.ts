// @vitest-environment node
// Integration test (vitest, `pnpm test:int`): OUTBOUND_OFF=1 really keeps the shop's outside services silent —
// with keys present, Telegram (lib/notify.server tg), e-mails (lib/emails.server), SendPulse and Checkbox make no
// network call and send nothing; without the flag tg does reach fetch. global fetch is stubbed (nothing leaves the
// machine either way); Payload is a stub object, no DB is opened.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { aiOff } from '@/lib/ai.server'
import { tg } from '@/lib/notify.server'
import { orderPlaced } from '@/lib/emails.server'
import { addContacts, sendpulseConfigured } from '@/lib/sendpulse.server'
import { checkboxConfigured, issueReceipt } from '@/lib/checkbox.server'
import type { Order } from '@/payload-types'

const KEYS = {
  TELEGRAM_BOT_TOKEN: '123:fake',
  SENDPULSE_CLIENT_ID: 'fake',
  SENDPULSE_CLIENT_SECRET: 'fake',
  CHECKBOX_LICENSE_KEY: 'fake',
  CHECKBOX_PIN: '0000',
}

type FakePayload = Parameters<typeof orderPlaced>[0] & { sendEmail: ReturnType<typeof vi.fn> }
const fakePayload = () =>
  ({
    findGlobal: vi.fn(async () => ({})),
    sendEmail: vi.fn(async () => undefined),
    update: vi.fn(),
    logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() },
  }) as unknown as FakePayload

const order = {
  id: 1,
  orderNumber: 1001,
  customerEmail: 'buyer@example.test',
  amount: 28900,
  lines: [],
  payment: { type: 'cod' },
  contact: { fullName: 'Тест', phone: '+380671234567' },
  delivery: { summary: 'Нова Пошта' },
} as unknown as Order

describe('OUTBOUND_OFF', () => {
  let fetchMock: ReturnType<typeof vi.fn>
  beforeEach(() => {
    for (const [k, v] of Object.entries(KEYS)) vi.stubEnv(k, v)
    fetchMock = vi.fn(async () => new Response('{"ok":true,"result":{}}'))
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(console, 'info').mockImplementation(() => undefined)
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('without the flag Telegram goes to fetch (the stub)', async () => {
    vi.stubEnv('OUTBOUND_OFF', '')
    await tg('getMe')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('AI_ALLOWED opens Claude alone: Telegram stays blocked, guests stay without AI', async () => {
    vi.stubEnv('OUTBOUND_OFF', '1')
    expect(aiOff()).toBe(true)
    vi.stubEnv('AI_ALLOWED', '1')
    expect(aiOff()).toBe(false)
    expect((await tg('getMe')).ok).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
    vi.stubEnv('GUEST_ADMIN', '1')
    vi.stubEnv('NODE_ENV', 'production')
    expect(aiOff()).toBe(true)
  })

  it('with the flag nothing reaches fetch or the mail adapter', async () => {
    vi.stubEnv('OUTBOUND_OFF', '1')
    const payload = fakePayload()

    expect((await tg('sendMessage', { chat_id: 1, text: 'x' })).ok).toBe(false)
    expect(sendpulseConfigured()).toBe(false)
    expect(await addContacts(payload, [{ email: 'a@example.test' }])).toBe(false)
    expect(checkboxConfigured()).toBe(false)
    expect((await issueReceipt(payload, order)).ok).toBe(false)
    await orderPlaced(payload, order)

    expect(fetchMock).not.toHaveBeenCalled()
    expect(payload.sendEmail).not.toHaveBeenCalled()
    expect(console.info).toHaveBeenCalledWith(
      expect.stringContaining('[OUTBOUND_OFF] blocked: email'),
    )
  })
})
