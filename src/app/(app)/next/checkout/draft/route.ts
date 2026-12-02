// POST /next/checkout/draft { key, form, items, attribution }: the checkout page keeps the form so far as an
// unfinished checkout (lib/checkout/drafts.server saveDraft) once a phone or email is valid → { ok, token }.
// Same-origin only.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { saveDraft } from '@/lib/checkout/drafts.server'
import { originOf } from '@/lib/checkout/origin'

export async function POST(req: NextRequest): Promise<Response> {
  const from = req.headers.get('origin')
  if (from && from !== originOf(req)) return Response.json({ ok: false }, { status: 403 })
  const body = await req.json().catch(() => null)
  if (!body) return Response.json({ ok: false }, { status: 400 })
  try {
    const payload = await getPayload({ config: configPromise })
    return Response.json(await saveDraft(payload, body))
  } catch (e) {
    console.error('draft:', (e as Error).message)
    return Response.json({ ok: false }, { status: 500 })
  }
}
