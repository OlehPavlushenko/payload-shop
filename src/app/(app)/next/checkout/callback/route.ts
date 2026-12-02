// POST /next/checkout/callback { key, name, phone, form, items, attribution }: «Передзвоніть мені» from the
// checkout page → the draft marked as a callback and the managers told in Telegram (lib/checkout/drafts.server
// requestCallback) → { ok, message? }. Same-origin only.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { requestCallback } from '@/lib/checkout/drafts.server'
import { originOf } from '@/lib/checkout/origin'

export async function POST(req: NextRequest): Promise<Response> {
  const from = req.headers.get('origin')
  if (from && from !== originOf(req)) return Response.json({ ok: false }, { status: 403 })
  const body = await req.json().catch(() => null)
  if (!body) return Response.json({ ok: false }, { status: 400 })
  try {
    const payload = await getPayload({ config: configPromise })
    const r = await requestCallback(payload, body)
    return Response.json(r, { status: r.ok ? 200 : 400 })
  } catch (e) {
    console.error('callback:', (e as Error).message)
    return Response.json({ ok: false, message: 'Не вдалося надіслати. Зателефонуйте нам, будь ласка.' }, { status: 500 })
  }
}
