// POST /next/checkout/draft { key, form, items, attribution }: the checkout page keeps the form so far as an
// unfinished checkout (lib/checkout/drafts.server saveDraft) once a phone or email is valid → { ok }. A new draft
// sets the httpOnly «bh-draft» cookie with its token; later saves of that key need it. Same-origin only, at most
// 30 saves a minute per IP. Uses lib/http.server and the Payload Local API.
import { featureGate } from '@/lib/features'
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { draftTokenOf, saveDraft } from '@/lib/checkout/drafts.server'
import { ipOf, rateLimit, sameOrigin } from '@/lib/http.server'
import { logError } from '@/lib/log.server'

export async function POST(req: NextRequest): Promise<Response> {
  const off = featureGate('recovery')
  if (off) return off
  if (!sameOrigin(req)) return Response.json({ ok: false }, { status: 403 })
  if (!rateLimit(`draft:${ipOf(req)}`, 30, 60_000))
    return Response.json({ ok: false }, { status: 429 })
  const body = await req.json().catch(() => null)
  if (!body || typeof body !== 'object') return Response.json({ ok: false }, { status: 400 })
  try {
    const payload = await getPayload({ config: configPromise })
    const { ok, cookie } = await saveDraft(
      payload,
      body,
      draftTokenOf(req.headers.get('cookie'), body.key),
    )
    return Response.json({ ok }, cookie ? { headers: { 'Set-Cookie': cookie } } : undefined)
  } catch (e) {
    logError('draft', e)
    return Response.json({ ok: false }, { status: 500 })
  }
}
