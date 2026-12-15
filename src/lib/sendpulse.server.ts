// SendPulse for the newsletters (server only): every subscriber — from the footer, the −10% popup, the spin wheel
// and buyers who ticked «Хочу отримувати знижки» at checkout — goes into one SendPulse address book, where the
// shop writes and sends its campaigns (templates, statistics and unsubscribe are SendPulse's). Keys:
// SENDPULSE_CLIENT_ID / SENDPULSE_CLIENT_SECRET (SendPulse → Налаштування акаунта → API). The book is made on the
// first sync («<shop> — сайт») and its id kept in the Promo global (newsletter.bookId). The access token lives an
// hour and is kept in memory. Failures never reach the buyer: they're logged and stored on the subscriber.
// OUTBOUND_OFF=1 (smoke tests): counts as not configured, and any call is refused before the network.
import type { Payload } from 'payload'

import { logBlocked, outboundOff } from './notify.server'

const API = 'https://api.sendpulse.com'
let token: { value: string; until: number } | null = null

export const sendpulseConfigured = () =>
  !outboundOff() && !!(process.env.SENDPULSE_CLIENT_ID && process.env.SENDPULSE_CLIENT_SECRET)

async function accessToken() {
  if (outboundOff()) {
    logBlocked('sendpulse')
    throw new Error('SendPulse: OUTBOUND_OFF')
  }
  if (token && Date.now() < token.until) return token.value
  const r = await fetch(`${API}/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      client_id: process.env.SENDPULSE_CLIENT_ID,
      client_secret: process.env.SENDPULSE_CLIENT_SECRET,
    }),
    cache: 'no-store',
  })
  const d = (await r.json()) as {
    access_token?: string
    expires_in?: number
    message?: string
    error_description?: string
  }
  if (!r.ok || !d.access_token)
    throw new Error(d.error_description || d.message || `SendPulse: вхід не вдався (${r.status})`)
  token = { value: d.access_token, until: Date.now() + ((d.expires_in ?? 3600) - 60) * 1000 }
  return token.value
}

async function sp<T>(method: string, path: string, body?: object): Promise<T> {
  const r = await fetch(`${API}${path}`, {
    method,
    headers: { Authorization: `Bearer ${await accessToken()}`, 'Content-Type': 'application/json' },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: 'no-store',
  })
  const d = (await r.json().catch(() => ({}))) as T & { message?: string; error?: string }
  if (!r.ok) throw new Error(d.message || d.error || `SendPulse ${r.status}`)
  return d
}

/** Any SendPulse API call with the shop's token (lib/sms.server sends SMS through it). */
export const sendpulseRequest = sp

/** The shop's address book id: kept in the Promo global, made on first use. */
async function bookId(payload: Payload): Promise<number> {
  const promo = await payload.findGlobal({ slug: 'promo', depth: 0, overrideAccess: true })
  const kept = Number(promo.newsletter?.bookId)
  if (kept) return kept
  const name = promo.newsletter?.bookName || `${process.env.SITE_NAME || 'Магазин'} — сайт`
  const made = await sp<{ id: number }>('POST', '/addressbooks', { bookName: name })
  await payload.updateGlobal({
    slug: 'promo',
    overrideAccess: true,
    data: { newsletter: { ...promo.newsletter, bookId: made.id, bookName: name } },
    context: { disableRevalidate: true },
  })
  return made.id
}

export type Contact = {
  email: string
  name?: string | null
  phone?: string | null
  source?: string | null
}

/** Adds contacts to the book (SendPulse ignores ones already there); false = not sent (no keys or nobody). */
export async function addContacts(payload: Payload, list: Contact[]): Promise<boolean> {
  if (!sendpulseConfigured() || !list.length) return false
  const id = await bookId(payload)
  for (let i = 0; i < list.length; i += 100) {
    await sp('POST', `/addressbooks/${id}/emails`, {
      emails: list.slice(i, i + 100).map((c) => ({
        email: c.email,
        variables: {
          ...(c.name ? { Name: c.name } : {}),
          ...(c.phone ? { Phone: c.phone.replace(/\D/g, '') } : {}),
          ...(c.source ? { source: c.source } : {}),
        },
      })),
    })
  }
  return true
}

/** For the admin: connected?, the book and how many contacts SendPulse holds. */
export async function newsletterState(payload: Payload) {
  if (!sendpulseConfigured()) return { configured: false as const }
  try {
    const id = await bookId(payload)
    const [book] = await sp<{ name: string; all_email_qty: number; active_email_qty: number }[]>(
      'GET',
      `/addressbooks/${id}`,
    )
    return {
      configured: true as const,
      ok: true,
      bookId: id,
      name: book?.name,
      total: book?.all_email_qty ?? 0,
      active: book?.active_email_qty ?? 0,
    }
  } catch (e) {
    return { configured: true as const, ok: false, error: (e as Error).message }
  }
}
