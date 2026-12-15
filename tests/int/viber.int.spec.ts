// @vitest-environment node
// Integration test (vitest, `pnpm test:int`): «Спершу Viber» in lib/sms.server builds the right request for each
// service — TurboSMS: one hybrid message (viber with the button + sms fallback, or viber alone with «Лише Viber»);
// SendPulse: the sender's id from GET /viber/senders, then POST /viber with the button and resend_sms; Viber off →
// a plain SMS. global fetch is stubbed (nothing leaves the machine); Payload is a stub object (the log row).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { sendSms, type SmsSettings } from '@/lib/sms.server'

type Call = { url: string; body: Record<string, unknown> | null }
let calls: Call[] = []
const payload = {
  create: vi.fn(async () => ({})),
  findGlobal: vi.fn(async () => ({})),
  logger: { warn: vi.fn() },
} as never

function stub(answer: (url: string) => unknown) {
  vi.stubGlobal('fetch', async (url: string, init?: { body?: string }) => {
    calls.push({ url, body: init?.body ? JSON.parse(init.body) : null })
    return new Response(JSON.stringify(answer(url)), { status: 200 })
  })
}

const msg = {
  phone: '067 123 45 67',
  text: 'Курс закінчується. Повторити: https://shop/x',
  event: 'reorder' as const,
  button: { caption: 'Повторити замовлення', url: 'https://shop/x' },
  viberText: 'Курс закінчується.',
}

beforeEach(() => {
  calls = []
  vi.stubEnv('OUTBOUND_OFF', '')
  vi.stubEnv('TURBOSMS_TOKEN', 'fake')
  vi.stubEnv('SENDPULSE_CLIENT_ID', 'fake')
  vi.stubEnv('SENDPULSE_CLIENT_SECRET', 'fake')
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe('Viber first', () => {
  const turbo: SmsSettings = {
    enabled: true,
    provider: 'turbosms',
    sender: 'Shop',
    viber: true,
    viberSender: 'ShopViber',
  }
  const ok = () => ({
    response_code: 0,
    response_result: [{ message_id: 'm1', response_status: 'OK' }],
  })

  it('TurboSMS: hybrid viber + sms in one request', async () => {
    stub(ok)
    const r = await sendSms(payload, msg, turbo)
    expect(r.ok).toBe(true)
    const b = calls[0].body as {
      recipients: string[]
      viber: Record<string, unknown>
      sms: Record<string, unknown>
    }
    expect(calls[0].url).toContain('turbosms.ua/message/send.json')
    expect(b.recipients).toEqual(['380671234567'])
    expect(b.viber).toMatchObject({
      sender: 'ShopViber',
      text: 'Курс закінчується.',
      caption: 'Повторити замовлення',
      action: 'https://shop/x',
      ttl: 3600,
    })
    expect(b.sms).toEqual({ sender: 'Shop', text: msg.text })
  })

  it('TurboSMS: «Лише Viber» sends no SMS part', async () => {
    stub(ok)
    await sendSms(payload, msg, { ...turbo, viberOnly: true, sender: '' })
    expect((calls[0].body as { sms?: unknown }).sms).toBeUndefined()
  })

  it('Viber off: a plain SMS', async () => {
    stub(ok)
    await sendSms(payload, msg, { ...turbo, viber: false })
    expect(calls[0].body).toEqual({
      recipients: ['380671234567'],
      sms: { sender: 'Shop', text: msg.text },
    })
  })

  it('SendPulse: sender id by name, then /viber with the button and resend_sms', async () => {
    stub((url) =>
      url.includes('oauth')
        ? { access_token: 't', expires_in: 3600 }
        : url.endsWith('/viber/senders')
          ? [{ id: 7, name: 'ShopViber', status: 'verified' }]
          : { result: true, data: { task_id: 99 } },
    )
    const r = await sendSms(payload, msg, { ...turbo, provider: 'sendpulse' })
    expect(r).toMatchObject({ ok: true, id: '99' })
    const send = calls.find((c) => c.url.endsWith('/viber') && c.body)!
    expect(send.body).toMatchObject({
      recipients: [380671234567],
      message: 'Курс закінчується.',
      message_type: 2,
      sender_id: 7,
      send_date: 'now',
      additional: {
        button: { text: 'Повторити замовлення', link: 'https://shop/x' },
        resend_sms: { status: true, sms_text: msg.text, sms_sender_name: 'Shop' },
      },
    })
  })
})
