// GET /next/reorder?ref=<order number>.<signature> — the «Повторити замовлення» link of a «курс закінчується»
// reminder (lib/reorder.server reorderPayload): { ok, items, form, code } for the checkout to refill the cart, the
// delivery form and the one-off code; unknown / forged → { ok: false }. 20 a minute per IP. Payload Local API.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { ipOf, rateLimit } from '@/lib/http.server'
import { reorderPayload } from '@/lib/reorder.server'

export async function GET(req: NextRequest): Promise<Response> {
  const headers = { 'Cache-Control': 'no-store' }
  if (!rateLimit(`reorder:${ipOf(req)}`, 20, 60_000))
    return Response.json({ ok: false }, { status: 429, headers })
  const ref = (req.nextUrl.searchParams.get('ref') ?? '').slice(0, 40)
  const payload = await getPayload({ config: configPromise })
  const d = await reorderPayload(payload, ref).catch(() => null)
  return Response.json(d && d.items.length ? { ok: true, ...d } : { ok: false }, { headers })
}
