// GET /next/delivery: carrier directories for the checkout page (lib/checkout/carriers.server).
//   ?carrier=np|meest|delivery&list=cities&q=Київ            → [{ id, name, hint? }]
//   ?carrier=np|meest|delivery&list=points&city=<id>&type=branch|postomat&q=12 → [{ id, name }]
//   ?carrier=np&list=price&city=<id>&method=warehouse|postomat|courier&amount=<₴>&cod=1 → { cost, codFee } | null
//     (lib/checkout/novaposhta.server estimate: what the buyer pays Nova Poshta, shown at the checkout as «≈ N ₴»)
// The browser never sees the Nova Poshta key. A carrier that doesn't answer → 502 with a Ukrainian message.
// Limits per IP (the shop's carrier key is spent on each call): 120 directory lookups and 30 price estimates a minute.
import type { NextRequest } from 'next/server'

import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { findCities, findPoints } from '@/lib/checkout/carriers.server'
import { estimate } from '@/lib/checkout/novaposhta.server'
import { CARRIERS, type Carrier } from '@/lib/checkout/options'
import { ipOf, rateLimit } from '@/lib/http.server'

export async function GET(req: NextRequest): Promise<Response> {
  const p = req.nextUrl.searchParams
  const carrier = p.get('carrier') as Carrier
  if (!carrier || !CARRIERS[carrier]?.directory) return Response.json([])
  const q = (p.get('q') ?? '').slice(0, 80)
  const price = p.get('list') === 'price'
  if (!rateLimit(`delivery:${price ? 'price' : 'list'}:${ipOf(req)}`, price ? 30 : 120, 60_000)) {
    return Response.json(price ? null : { error: 'Забагато запитів. Зачекайте хвилину.' }, {
      status: 429,
    })
  }
  if (price) {
    if (carrier !== 'np') return Response.json(null)
    try {
      const payload = await getPayload({ config: configPromise })
      const est = await estimate(payload, {
        cityRef: (p.get('city') ?? '').slice(0, 64),
        method: p.get('method') ?? 'warehouse',
        amountUAH: Math.min(1_000_000, Math.max(0, Number(p.get('amount')) || 0)),
        cod: p.get('cod') === '1',
      })
      return Response.json(est, { headers: { 'Cache-Control': 'private, max-age=600' } })
    } catch (e) {
      console.error('delivery price:', (e as Error).message)
      return Response.json(null)
    }
  }
  try {
    const list =
      p.get('list') === 'points'
        ? await findPoints(
            carrier,
            (p.get('city') ?? '').slice(0, 64),
            p.get('type') ?? 'branch',
            q,
          )
        : await findCities(carrier, q)
    return Response.json(list, { headers: { 'Cache-Control': 'private, max-age=300' } })
  } catch (e) {
    console.error('delivery directory:', (e as Error).message)
    return Response.json({ error: 'Довідник перевізника зараз недоступний' }, { status: 502 })
  }
}
