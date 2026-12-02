// POST /next/reviews { product, rating, name, email?, text, company }: a buyer's review from the product page
// (lib/reviews.server) → { ok } or { ok: false, message }. Same-origin only; «company» is a honeypot.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { originOf } from '@/lib/checkout/origin'
import { submitReview } from '@/lib/reviews.server'

export async function POST(req: NextRequest): Promise<Response> {
  const from = req.headers.get('origin')
  if (from && from !== originOf(req)) return Response.json({ ok: false }, { status: 403 })
  const body = await req.json().catch(() => null)
  if (!body) return Response.json({ ok: false, message: 'Порожній запит' }, { status: 400 })
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'local'
  try {
    const payload = await getPayload({ config: configPromise })
    const r = await submitReview(payload, body, ip)
    return Response.json(r, { status: r.ok ? 200 : 400 })
  } catch (e) {
    console.error('review:', (e as Error).message)
    return Response.json({ ok: false, message: 'Не вдалося надіслати. Спробуйте ще раз.' }, { status: 500 })
  }
}
