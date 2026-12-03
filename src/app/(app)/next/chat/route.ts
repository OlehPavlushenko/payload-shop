// The site chat's API (the window: components/Chat; the logic: lib/chat.server):
// - POST { action: 'start', name, contact, text, website (honeypot), elapsed, page, cart, turnstile } → { token, thread }
// - POST { action: 'send', id, token, text } → { thread }
// - POST { action: 'read', id, token } → marks the managers' answers read
// - GET ?id=&token= → { thread, unread } (the widget polls it; it also brings managers' Telegram replies in)
// Same-origin only. Uses the Payload Local API.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { buyerSend, markRead, readThread, startThread } from '@/lib/chat.server'

const ipOf = (req: NextRequest) => req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'local'
const sameOrigin = (req: NextRequest) => {
  const from = req.headers.get('origin')
  return !from || from === req.nextUrl.origin
}
const answer = (r: { ok: boolean; status?: number } & object) => Response.json(r, { status: r.ok ? 200 : (r.status ?? 400) })

export async function GET(req: NextRequest): Promise<Response> {
  const id = req.nextUrl.searchParams.get('id') ?? ''
  const token = req.nextUrl.searchParams.get('token') ?? ''
  const payload = await getPayload({ config: configPromise })
  return answer(await readThread(payload, id, token))
}

export async function POST(req: NextRequest): Promise<Response> {
  if (!sameOrigin(req)) return Response.json({ ok: false }, { status: 403 })
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const payload = await getPayload({ config: configPromise })
  const ip = ipOf(req)
  if (b.action === 'start') return answer(await startThread(payload, b, ip, req.headers.get('user-agent') ?? ''))
  if (b.action === 'send') return answer(await buyerSend(payload, String(b.id ?? ''), String(b.token ?? ''), b.text, ip))
  if (b.action === 'read') {
    await markRead(payload, String(b.id ?? ''), String(b.token ?? ''))
    return Response.json({ ok: true })
  }
  return Response.json({ ok: false, message: 'Невідома дія' }, { status: 400 })
}
