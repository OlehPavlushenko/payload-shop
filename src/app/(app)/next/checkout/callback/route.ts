// POST /next/checkout/callback { key, name, phone, form, items, attribution }: «Передзвоніть мені» from the
// checkout page → the draft marked as a callback and the managers told in Telegram (lib/checkout/drafts.server
// requestCallback) → { ok, message? }. An existing draft needs this browser's «bh-draft» cookie; a new one sets it.
// Same-origin only; at most 3 requests per 10 minutes per IP (each one pings the managers' Telegram).
// Uses lib/http.server and the Payload Local API.
import { featureGate } from '@/lib/features'
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { draftTokenOf, requestCallback } from '@/lib/checkout/drafts.server'
import { ipOf, rateLimit, sameOrigin } from '@/lib/http.server'

export async function POST(req: NextRequest): Promise<Response> {
  const off = featureGate('recovery')
  if (off) return off
  if (!sameOrigin(req)) return Response.json({ ok: false }, { status: 403 })
  if (!rateLimit(`callback:${ipOf(req)}`, 3, 10 * 60_000)) {
    return Response.json(
      { ok: false, message: 'Запит уже надіслано — ми зателефонуємо. Або наберіть нас самі.' },
      { status: 429 },
    )
  }
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') return Response.json({ ok: false }, { status: 400 })
  try {
    const payload = await getPayload({ config: configPromise })
    const { cookie, ...r } = await requestCallback(
      payload,
      body,
      draftTokenOf(req.headers.get('cookie'), body.key),
    )
    return Response.json(r, {
      status: r.ok ? 200 : 400,
      ...(cookie ? { headers: { 'Set-Cookie': cookie } } : {}),
    })
  } catch (e) {
    console.error('callback:', (e as Error).message)
    return Response.json(
      { ok: false, message: 'Не вдалося надіслати. Зателефонуйте нам, будь ласка.' },
      { status: 500 },
    )
  }
}
