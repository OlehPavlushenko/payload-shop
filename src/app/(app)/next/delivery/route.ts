// GET /next/delivery: carrier directories for the checkout page (lib/checkout/carriers.server).
//   ?carrier=np|meest|delivery&list=cities&q=Київ            → [{ id, name, hint? }]
//   ?carrier=np|meest|delivery&list=points&city=<id>&type=branch|postomat&q=12 → [{ id, name }]
// The browser never sees the Nova Poshta key. A carrier that doesn't answer → 502 with a Ukrainian message.
import type { NextRequest } from 'next/server'

import { findCities, findPoints } from '@/lib/checkout/carriers.server'
import { CARRIERS, type Carrier } from '@/lib/checkout/options'

export async function GET(req: NextRequest): Promise<Response> {
  const p = req.nextUrl.searchParams
  const carrier = p.get('carrier') as Carrier
  if (!carrier || !CARRIERS[carrier]?.directory) return Response.json([])
  const q = (p.get('q') ?? '').slice(0, 80)
  try {
    const list =
      p.get('list') === 'points'
        ? await findPoints(carrier, (p.get('city') ?? '').slice(0, 64), p.get('type') ?? 'branch', q)
        : await findCities(carrier, q)
    return Response.json(list, { headers: { 'Cache-Control': 'private, max-age=300' } })
  } catch (e) {
    console.error('delivery directory:', (e as Error).message)
    return Response.json({ error: 'Довідник перевізника зараз недоступний' }, { status: 502 })
  }
}
