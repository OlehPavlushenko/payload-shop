// GET /next/checkout/resume?ref=<key>.<token>: the manager's resume link opened by the buyer → { ok, key, token,
// items: [{ product, variant, quantity }], form } for the checkout page to refill the cart and the form
// (lib/checkout/drafts.server resumeDraft). Unknown or finished → { ok: false }.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { resumeDraft } from '@/lib/checkout/drafts.server'

export async function GET(req: NextRequest): Promise<Response> {
  const ref = (req.nextUrl.searchParams.get('ref') ?? '').slice(0, 140)
  const payload = await getPayload({ config: configPromise })
  const d = await resumeDraft(payload, ref).catch(() => null)
  return Response.json(d ? { ok: true, ...d } : { ok: false }, { headers: { 'Cache-Control': 'no-store' } })
}
