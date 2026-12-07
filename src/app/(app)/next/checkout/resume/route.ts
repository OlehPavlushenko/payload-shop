// GET /next/checkout/resume?ref=<key>.<token>: the manager's resume link opened by the buyer → { ok, key, token,
// items: [{ product, variant, quantity }], form } for the checkout page to refill the cart and the form
// (lib/checkout/drafts.server resumeDraft) and the «bh-draft» cookie, so this browser's autosaves update that
// draft. Unknown or finished → { ok: false }.
import { featureGate } from '@/lib/features'
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { draftCookie, resumeDraft } from '@/lib/checkout/drafts.server'

export async function GET(req: NextRequest): Promise<Response> {
  const off = featureGate('recovery')
  if (off) return off
  const ref = (req.nextUrl.searchParams.get('ref') ?? '').slice(0, 140)
  const payload = await getPayload({ config: configPromise })
  const d = await resumeDraft(payload, ref).catch(() => null)
  const headers: Record<string, string> = { 'Cache-Control': 'no-store' }
  if (d) headers['Set-Cookie'] = draftCookie(d.key, d.token)
  return Response.json(d ? { ok: true, ...d } : { ok: false }, { headers })
}
