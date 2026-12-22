// Endpoints of «Реклама й конверсії» (globals/AdTracking), owner / developer only, for the page's panel
// (components/admin/AdTrackingPanel): GET /api/globals/ad-tracking/state — what was sent and the accounts' state;
// POST /api/globals/ad-tracking/test — a test purchase to Meta and TikTok (with the test code) and to GA4's validation
// server.
// Uses access/roles, lib/api.server, lib/ads/server.
import type { Endpoint, PayloadRequest } from 'payload'

import { can } from '@/access/roles'
import { fail } from '@/lib/api.server'

type Handler = (req: PayloadRequest) => Promise<Response>
const owner =
  (fn: Handler): Handler =>
  async (req) => {
    if (!can(req.user, 'setup')) return fail('Лише для власника чи розробника', 403)
    try {
      return await fn(req)
    } catch (e) {
      return fail((e as Error).message)
    }
  }

export const adTrackingEndpoints: Endpoint[] = [
  {
    path: '/state',
    method: 'get',
    handler: owner(async (req) => {
      const { adState } = await import('@/lib/ads/server')
      return Response.json(await adState(req.payload))
    }),
  },
  {
    path: '/test',
    method: 'post',
    handler: owner(async (req) => {
      const { sendTest } = await import('@/lib/ads/server')
      return Response.json({ ok: true, results: await sendTest(req.payload) })
    }),
  },
]
