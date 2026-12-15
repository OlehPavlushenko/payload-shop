// GET /next/watch?product=<id>&kind=stock|price[&since=<ms>] — for the product page's «Повідомити в Telegram» /
// «Стежити за ціною»: the bot deep link (lib/productWatch.server watchLink), and with `since` whether a watch was
// saved after that moment (it first reads the bot's waiting «Start» messages via linkBuyersThrottled — once per 2 s at most — which also links
// watches). { ok, url, linked }; url is null when the shop has no bot (the page then offers only e-mail).
// POST /next/watch { product, email, company } — «Повідомити про наявність» by e-mail (lib/productWatch.server
// watchByEmail): same-origin, «company» is a honeypot, 5 an hour per IP. { ok } or { ok: false, message }.
// Payload Local API, lib/http.server.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { linkBuyersThrottled } from '@/lib/buyerTelegram.server'
import { ipOf, rateLimit, sameOrigin } from '@/lib/http.server'
import { watchByEmail, watchedSince, watchLink, type WatchKind } from '@/lib/productWatch.server'

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export async function POST(req: NextRequest): Promise<Response> {
  if (!sameOrigin(req)) return Response.json({ ok: false }, { status: 403 })
  const body = (await req.json().catch(() => null)) as {
    product?: unknown
    email?: unknown
    company?: unknown
  } | null
  const product = Number(body?.product)
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase().slice(0, 200) : ''
  if (!Number.isInteger(product) || product <= 0)
    return Response.json({ ok: false }, { status: 400 })
  if (!EMAIL.test(email))
    return Response.json({ ok: false, message: 'Перевірте e-mail' }, { status: 400 })
  // A bot filled the hidden field: answer as if saved
  if (body?.company) return Response.json({ ok: true })
  if (!rateLimit(`watch:${ipOf(req)}`, 5, 60 * 60 * 1000)) {
    return Response.json(
      { ok: false, message: 'Забагато спроб, спробуйте пізніше' },
      { status: 429 },
    )
  }
  const payload = await getPayload({ config: configPromise })
  const ok = await watchByEmail(payload, product, email)
  return Response.json({ ok }, { status: ok ? 200 : 404 })
}

export async function GET(req: NextRequest): Promise<Response> {
  const sp = req.nextUrl.searchParams
  const product = Number(sp.get('product'))
  const kind = (sp.get('kind') === 'price' ? 'price' : 'stock') as WatchKind
  if (!Number.isInteger(product) || product <= 0)
    return Response.json({ ok: false }, { status: 400 })
  const url = await watchLink(product, kind)
  if (!url) return Response.json({ ok: true, url: null, linked: false })
  const since = Number(sp.get('since'))
  let linked = false
  if (since > 0) {
    const payload = await getPayload({ config: configPromise })
    await linkBuyersThrottled(payload)
    linked = await watchedSince(payload, product, kind, new Date(since - 5000))
  }
  return Response.json({ ok: true, url, linked })
}
