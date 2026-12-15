// GET /next/bonus: the bonus rules for the pages (on, percent earned, the share an order may pay) and, for a
// logged-in buyer, their balance ({ enabled, percent, maxShare, loggedIn, balance } — kopecks). The checkout shows
// «Списати N бонусів» and «+N бонусів за це замовлення» from it; the server recounts at the order
// (lib/checkout/placeOrder.server). Payload Local API.
import configPromise from '@payload-config'
import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'

import { bonusSettingsOf } from '@/lib/bonuses'
import { bonusBalance } from '@/lib/bonuses.server'

export async function GET(): Promise<Response> {
  const payload = await getPayload({ config: configPromise })
  const [settings, { user }] = await Promise.all([
    payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true }),
    payload.auth({ headers: await getHeaders() }),
  ])
  const rules = bonusSettingsOf(settings.bonuses)
  const loggedIn = user?.collection === 'users'
  const balance = loggedIn && rules.enabled ? await bonusBalance(payload, user.id) : 0
  return Response.json(
    { ...rules, loggedIn, balance },
    { headers: { 'Cache-Control': 'private, no-store' } },
  )
}
