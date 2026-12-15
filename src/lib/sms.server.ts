// SMS to buyers (order accepted / shipped with the ТТН / cancelled) through the shop's SMS provider: TurboSMS
// (api.turbosms.ua, token TURBOSMS_TOKEN — «Налаштування API» in its cabinet, HTTP API on) or SendPulse (the same
// SENDPULSE_CLIENT_ID / SECRET as the newsletters, POST /sms/send). Which one, the sender (alpha name registered with
// the provider), the events and the texts: «Оформлення замовлення → Сповіщення → SMS покупцям» (CheckoutSettings.sms).
// Every attempt goes to the sms-log collection (Налаштування → Для розробника). Phones are normalised to
// 380XXXXXXXXX; anything else is skipped. OUTBOUND_OFF blocks sending (logged as «blocked»). Server only.
// «Спершу Viber» (sms.viber — through the SAME service as the SMS, with a paid Viber sender registered there): the
// message goes as a Viber business message (promotional, a button when the caller gives one, lives 1 hour) and, unless
// «Лише Viber», the service itself sends the SMS when Viber is not delivered (not a Viber user, blocked, expired):
// TurboSMS — a hybrid message (viber + sms in one request); SendPulse — POST /viber with additional.resend_sms (the
// sender's numeric id is looked up by its name in GET /viber/senders). The log's «Сервіс» says «… · Viber → SMS».
import type { Payload } from 'payload'

import type { Order } from '@/payload-types'

import { formatUAH } from './currency'
import { logBlocked, outboundOff } from './notify.server'

export type SmsProvider = 'turbosms' | 'sendpulse'
export type SmsEvent =
  'placed' | 'shipped' | 'cancelled' | 'subscription' | 'reorder' | 'review' | 'test'
export type SmsSettings = {
  enabled?: boolean | null
  provider?: SmsProvider | null
  sender?: string | null
  placed?: boolean | null
  shipped?: boolean | null
  cancelled?: boolean | null
  onlyNoTelegram?: boolean | null
  placedText?: string | null
  shippedText?: string | null
  cancelledText?: string | null
  viber?: boolean | null
  viberSender?: string | null
  viberOnly?: boolean | null
}

/** Viber goes first when it is on, the service is TurboSMS and the Viber sender is set. */
export const viberOn = (s: SmsSettings) => !!s.viber && !!s.viberSender?.trim()
/** A Viber message's lifetime (seconds): after it TurboSMS counts it undelivered and the hybrid SMS goes. */
const VIBER_TTL = 3600

/** Texts used when the field is empty. Placeholders: {number} {sum} {ttn} {link}. */
export const SMS_DEFAULTS = {
  placed: 'Замовлення №{number} прийнято, {sum}. Статус: {link}',
  shipped: 'Замовлення №{number} відправлено, ТТН {ttn}.',
  cancelled: 'Замовлення №{number} скасовано. Якщо це помилка, зателефонуйте нам.',
} as const

/** The chosen service; nothing chosen = SendPulse (its keys usually come with the newsletters), TurboSMS only when
 *  that is the one key the server has */
export const providerOf = (s: SmsSettings): SmsProvider =>
  s.provider === 'sendpulse' || s.provider === 'turbosms'
    ? s.provider
    : providerKeySet('turbosms') && !providerKeySet('sendpulse')
      ? 'turbosms'
      : 'sendpulse'
export const providerKeySet = (p: SmsProvider) =>
  p === 'turbosms'
    ? !!process.env.TURBOSMS_TOKEN?.trim()
    : !!(process.env.SENDPULSE_CLIENT_ID && process.env.SENDPULSE_CLIENT_SECRET)

/** «067 123 45 67», «+38 (067) 123-45-67», «80671234567» → «380671234567»; null if it isn't a Ukrainian mobile. */
export function smsPhone(raw: string | null | undefined): string | null {
  let d = String(raw ?? '').replace(/\D/g, '')
  if (d.length === 10 && d.startsWith('0')) d = `38${d}`
  else if (d.length === 11 && d.startsWith('80')) d = `3${d}`
  return /^380\d{9}$/.test(d) ? d : null
}

/** How many SMS a text takes (Cyrillic: 70 characters in one, 67 per part when longer; Latin: 160 / 153). */
export function smsParts(text: string): number {
  const unicode = /[^\x00-\x7F]/.test(text)
  const one = unicode ? 70 : 160
  const part = unicode ? 67 : 153
  return text.length <= one ? 1 : Math.ceil(text.length / part)
}

export const smsSettings = async (payload: Payload) =>
  (
    (await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })) as {
      sms?: SmsSettings
    }
  ).sms ?? {}

type Sent = { ok: boolean; id?: string | null; error?: string }

async function turbo(path: string, body: unknown) {
  const r = await fetch(`https://api.turbosms.ua/${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.TURBOSMS_TOKEN?.trim() ?? ''}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body ?? {}),
    // No timeout on purpose: TurboSMS still sends after a client timeout, and a retry would send twice
  })
  return (await r.json().catch(() => ({}))) as {
    response_code?: number
    response_status?: string
    response_result?: unknown
  }
}

type Viber = {
  sender: string
  text: string
  button?: { caption: string; url: string } | null
  only: boolean
}

async function sendTurbo(
  phone: string,
  text: string,
  sender: string,
  viber?: Viber | null,
): Promise<Sent> {
  const sms = { sender, text }
  const body = viber
    ? {
        recipients: [phone],
        viber: {
          sender: viber.sender,
          text: viber.text,
          ttl: VIBER_TTL,
          ...(viber.button
            ? { caption: viber.button.caption.slice(0, 30), action: viber.button.url }
            : {}),
        },
        ...(viber.only ? {} : { sms }),
      }
    : { recipients: [phone], sms }
  const j = await turbo('message/send.json', body)
  const one = (Array.isArray(j.response_result) ? j.response_result[0] : null) as {
    message_id?: string | null
    response_status?: string
  } | null
  if (one?.message_id) return { ok: true, id: one.message_id }
  return {
    ok: false,
    error: one?.response_status || j.response_status || 'TurboSMS не прийняв повідомлення',
  }
}

let pulseSenders: { at: number; list: { id: number; name: string; status?: string }[] } | null =
  null

/** SendPulse Viber: the sender's id by its name (cached 10 min), then POST /viber with the SMS fallback. */
async function sendPulseViber(
  phone: string,
  text: string,
  sender: string,
  viber: Viber,
): Promise<Sent> {
  const { sendpulseRequest } = await import('./sendpulse.server')
  if (!pulseSenders || Date.now() - pulseSenders.at > 600_000) {
    type S = { id: number; name: string; status?: string }
    const got = await sendpulseRequest<S[] | { data?: S[] }>('GET', '/viber/senders')
    pulseSenders = { at: Date.now(), list: Array.isArray(got) ? got : (got.data ?? []) }
  }
  const found = pulseSenders.list.find(
    (x) => x.name?.trim().toLowerCase() === viber.sender.toLowerCase(),
  )
  if (!found) return { ok: false, error: `Viber-відправника «${viber.sender}» немає в SendPulse` }
  const j = await sendpulseRequest<{
    result?: boolean
    data?: { task_id?: number }
    message?: string
    error_code?: number
  }>('POST', '/viber', {
    recipients: [Number(phone)],
    message: viber.text,
    message_type: 2,
    sender_id: found.id,
    message_live_time: VIBER_TTL,
    send_date: 'now',
    additional: {
      ...(viber.button
        ? { button: { text: viber.button.caption.slice(0, 30), link: viber.button.url } }
        : {}),
      ...(viber.only
        ? {}
        : { resend_sms: { status: true, sms_text: text, sms_sender_name: sender } }),
    },
  })
  return j.result
    ? { ok: true, id: j.data?.task_id ? String(j.data.task_id) : null }
    : { ok: false, error: `SendPulse Viber: ${j.message || j.error_code || 'не прийняв'}` }
}

async function sendPulse(phone: string, text: string, sender: string): Promise<Sent> {
  const { sendpulseRequest } = await import('./sendpulse.server')
  const j = await sendpulseRequest<{ result?: boolean; campaign_id?: number; message?: string }>(
    'POST',
    '/sms/send',
    { sender, phones: [phone], body: text },
  )
  return j.result
    ? { ok: true, id: j.campaign_id ? String(j.campaign_id) : null }
    : { ok: false, error: j.message || 'SendPulse не прийняв повідомлення' }
}

/** Send one SMS and log it. Never throws: the result says what happened. */
export async function sendSms(
  payload: Payload,
  to: {
    phone?: string | null
    text: string
    event: SmsEvent
    orderNumber?: number | null
    /** Viber only: a button (the link) and the text without the bare link */
    button?: { caption: string; url: string } | null
    viberText?: string | null
  },
  s?: SmsSettings,
): Promise<Sent> {
  const settings = s ?? (await smsSettings(payload))
  const provider = providerOf(settings)
  const phone = smsPhone(to.phone)
  const sender = settings.sender?.trim() || ''
  const viber: Viber | null = viberOn(settings)
    ? {
        sender: settings.viberSender!.trim(),
        text: (to.button && to.viberText) || to.text,
        button: to.button,
        only: !!settings.viberOnly,
      }
    : null
  let res: Sent
  if (!phone) res = { ok: false, error: 'Номер не схожий на український мобільний' }
  else if (!sender && !viber?.only) res = { ok: false, error: 'Не вказано імʼя відправника' }
  else if (!providerKeySet(provider))
    res = {
      ok: false,
      error: `Немає ключа ${provider === 'turbosms' ? 'TurboSMS (TURBOSMS_TOKEN)' : 'SendPulse'} на сервері`,
    }
  else if (outboundOff()) {
    logBlocked(`sms ${to.event}`)
    res = { ok: false, error: 'blocked (OUTBOUND_OFF)' }
  } else {
    try {
      res =
        provider === 'turbosms'
          ? await sendTurbo(phone, to.text, sender, viber)
          : viber
            ? await sendPulseViber(phone, to.text, sender, viber)
            : await sendPulse(phone, to.text, sender)
    } catch (e) {
      res = { ok: false, error: (e as Error).message }
    }
  }
  await payload
    .create({
      collection: 'sms-log',
      overrideAccess: true,
      data: {
        phone: phone ?? String(to.phone ?? ''),
        text: to.text,
        event: to.event,
        orderNumber: to.orderNumber ?? null,
        provider: viber ? `${provider} · ${viber.only ? 'Viber' : 'Viber → SMS'}` : provider,
        parts: smsParts(to.text),
        status: res.ok ? 'sent' : 'failed',
        messageId: res.id ?? null,
        error: res.error ?? null,
      },
    })
    .catch((e) => payload.logger.warn(`[sms] log failed: ${(e as Error).message}`))
  return res
}

/** The provider's balance (TurboSMS: hryvnias; SendPulse: its account currency), null if unknown. */
export async function smsBalance(s: SmsSettings): Promise<string | null> {
  const provider = providerOf(s)
  if (!providerKeySet(provider) || outboundOff()) return null
  try {
    if (provider === 'turbosms') {
      const j = await turbo('user/balance.json', {})
      const b = (j.response_result as { balance?: number } | null)?.balance
      return typeof b === 'number' ? `${b.toFixed(2)} ₴` : null
    }
    const { sendpulseRequest } = await import('./sendpulse.server')
    const j = await sendpulseRequest<{ balance?: { main?: string; currency?: string } }>(
      'GET',
      '/user/balance/detail',
    )
    return j.balance?.main ? `${j.balance.main} ${j.balance.currency ?? ''}`.trim() : null
  } catch {
    return null
  }
}

/** A template with the order's values. */
export function smsText(
  template: string,
  o: Pick<
    Order,
    'orderNumber' | 'amount' | 'accessToken' | 'delivery' | 'payment' | 'paymentStatus'
  >,
  site: string,
) {
  const link = `${site}/checkout/thank-you?order=${o.orderNumber}&t=${o.accessToken}`
  return template
    .replaceAll('{number}', String(o.orderNumber ?? ''))
    .replaceAll('{sum}', formatUAH(o.amount ?? 0))
    .replaceAll('{ttn}', o.delivery?.waybill ?? '')
    .replaceAll('{link}', link)
    .replace(/\s+/g, ' ')
    .trim()
}
