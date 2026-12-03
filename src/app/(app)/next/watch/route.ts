// GET /next/watch?product=<id>&kind=stock|price[&since=<ms>] — for the product page's «Повідомити в Telegram» /
// «Стежити за ціною»: the bot deep link (lib/productWatch.server watchLink), and with `since` whether a watch was
// saved after that moment (it first reads the bot's waiting «Start» messages via linkBuyersThrottled — once per 2 s at most — which also links
// watches). { ok, url, linked }. Payload Local API.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { linkBuyersThrottled } from '@/lib/buyerTelegram.server'
import { watchedSince, watchLink, type WatchKind } from '@/lib/productWatch.server'

export async function GET(req: NextRequest): Promise<Response> {
  const sp = req.nextUrl.searchParams
  const product = Number(sp.get('product'))
  const kind = (sp.get('kind') === 'price' ? 'price' : 'stock') as WatchKind
  if (!Number.isInteger(product) || product <= 0) return Response.json({ ok: false }, { status: 400 })
  const url = await watchLink(product, kind)
  if (!url) return Response.json({ ok: false, message: 'Telegram не підключено' })
  const since = Number(sp.get('since'))
  let linked = false
  if (since > 0) {
    const payload = await getPayload({ config: configPromise })
    await linkBuyersThrottled(payload)
    linked = await watchedSince(payload, product, kind, new Date(since - 5000))
  }
  return Response.json({ ok: true, url, linked })
}
