// GET /next/cart/recommend?ids=1,2,3 (the cart's product ids): { upsell: number[] } — the cart carousel's products
// in order (CheckoutSettings «Рекомендації», else the bestsellers) — and with `addons=1` also { addons: { enabled,
// items } } for «Додати до замовлення» on the checkout. Public, read-only. Uses lib/recommendations.server.
import type { NextRequest } from 'next/server'

import { checkoutAddons, upsellIDs } from '@/lib/recommendations.server'
import { logError } from '@/lib/log.server'

export async function GET(req: NextRequest): Promise<Response> {
  const params = req.nextUrl.searchParams
  const ids = (params.get('ids') ?? '')
    .split(',')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 50)
  try {
    const [upsell, addons] = await Promise.all([
      upsellIDs(),
      params.get('addons') === '1' ? checkoutAddons(ids) : Promise.resolve(undefined),
    ])
    return Response.json({ upsell, ...(addons ? { addons } : {}) })
  } catch (e) {
    logError('recommend', e)
    return Response.json({ upsell: [], addons: { enabled: false, items: [] } })
  }
}
