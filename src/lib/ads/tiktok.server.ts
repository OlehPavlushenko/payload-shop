// TikTok's server-side purchase (Events API v1.3 event/track) for lib/ads/server: the request's body and the call. The
// pixel in the browser sends the same «Purchase» with the same event_id, TikTok counts it once. E-mail, phone (+380…)
// and the buyer's id go only as SHA-256. A filled test code makes every event a test one. An error comes as
// { code, message } (code 0 = accepted), also with HTTP 200.
import type { Order } from '@/payload-types'

import { adId } from './ids'
import {
  clean,
  itemId,
  linesOf,
  phoneDigits,
  sha,
  uah,
  type AdContext,
  type Settings,
} from './kit.server'

const TIKTOK_API = 'https://business-api.tiktok.com/open_api/v1.3/event/track/'

export const tiktokReady = (s: Settings) =>
  !!adId('tiktok', s.tiktok?.pixelId) && !!clean(s.tiktok?.accessToken)

export function tiktokBody(s: Settings, order: Order, ctx: AdContext, site: string) {
  const email = clean(order.customerEmail).toLowerCase()
  const phone = phoneDigits(order.contact?.phone)
  const testCode = clean(s.tiktok?.testCode)
  return {
    event_source: 'web',
    event_source_id: clean(s.tiktok?.pixelId),
    ...(testCode && { test_event_code: testCode }),
    data: [
      {
        event: 'Purchase',
        event_time: Math.floor(Date.now() / 1000),
        event_id: `purchase-${order.orderNumber}`,
        user: {
          ...(email && { email: sha(email) }),
          ...(phone && { phone: sha(`+${phone}`), external_id: sha(phone) }),
          ...(ctx.ttclid && { ttclid: ctx.ttclid }),
          ...(ctx.ttp && { ttp: ctx.ttp }),
          ...(ctx.ip && { ip: ctx.ip }),
          ...(ctx.ua && { user_agent: ctx.ua }),
        },
        page: { url: ctx.page ?? `${site}/checkout` },
        properties: {
          currency: 'UAH',
          value: uah(order.amount ?? 0),
          order_id: String(order.orderNumber),
          content_type: 'product',
          contents: linesOf(order).map((l) => ({
            content_id: itemId(l),
            content_name: l.title,
            quantity: l.quantity,
            price: uah(l.price),
          })),
        },
      },
    ],
  }
}

export async function postTiktok(s: Settings, body: unknown) {
  const res = await fetch(TIKTOK_API, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Access-Token': clean(s.tiktok?.accessToken) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  })
  const json = (await res.json().catch(() => ({}))) as { code?: number; message?: string }
  if (!res.ok || json.code !== 0) throw new Error(`TikTok: ${json.message ?? res.status}`)
}
