// GET /next/checkout/cod?phone=<phone>&amount=<kopecks> — the checkout's payment step asks whether cash on delivery
// is offered for this buyer and sum (lib/checkout/codGuard.server codCheck): { allowed, reason?, prepay } (prepay in
// kopecks). Only what the buyer may see — never the refusals or the risk notes. The order endpoint checks again
// (placeOrder), so this is advice for the page. 30 a minute per IP. Payload Local API, lib/http.server.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { codCheck } from '@/lib/checkout/codGuard.server'
import { ipOf, rateLimit } from '@/lib/http.server'

export async function GET(req: NextRequest): Promise<Response> {
  const sp = req.nextUrl.searchParams
  const amount = Math.round(Number(sp.get('amount')))
  const phone = (sp.get('phone') ?? '').slice(0, 40)
  if (!Number.isFinite(amount) || amount <= 0) return Response.json({ allowed: true, prepay: 0 })
  if (!rateLimit(`cod:${ipOf(req)}`, 30, 60_000))
    return Response.json({ allowed: true, prepay: 0 }, { status: 429 })
  const payload = await getPayload({ config: configPromise })
  const settings = await payload.findGlobal({
    slug: 'checkout-settings',
    depth: 0,
    overrideAccess: true,
  })
  const v = await codCheck(payload, settings, phone, amount)
  return Response.json({
    allowed: v.allowed,
    ...(v.reason ? { reason: v.reason } : {}),
    prepay: v.prepay,
  })
}
