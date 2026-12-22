// POST /next/track { events: [{ type, product? }] }: the storefront's interest events (lib/analytics), sent with
// navigator.sendBeacon; counted per day and product (lib/analytics.server record). Same-origin, bots skipped,
// at most 20 events a call. A/B test events ({ type: 'ab', test, v, step }) go to lib/ab.server recordAb, the page's
// speed ({ type: 'speed', … }, components/SpeedTrack) to lib/speed.server recordSpeed. Always 204.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { record, type TrackEvent } from '@/lib/analytics.server'
import { recordAb, type AbEvent } from '@/lib/ab.server'
import { featureOn } from '@/lib/features'
import { ipOf, rateLimit, sameOrigin } from '@/lib/http.server'
import { logError } from '@/lib/log.server'
import { recordSpeed, type SpeedEvent } from '@/lib/speed.server'

const BOT = /bot|crawl|spider|slurp|preview|lighthouse|headless/i

export async function POST(req: NextRequest): Promise<Response> {
  if (!sameOrigin(req) || BOT.test(req.headers.get('user-agent') ?? ''))
    return new Response(null, { status: 204 })
  try {
    const body = JSON.parse(await req.text()) as { events?: (TrackEvent | AbEvent | SpeedEvent)[] }
    if (Array.isArray(body.events) && body.events.length) {
      const payload = await getPayload({ config: configPromise })
      const ab = body.events.filter((e): e is AbEvent => e?.type === 'ab')
      const rest = body.events.filter(
        (e): e is TrackEvent => e?.type !== 'ab' && e?.type !== 'speed',
      )
      const speed = body.events.filter((e): e is SpeedEvent => e?.type === 'speed')
      if (rest.length) await record(payload, rest)
      if (ab.length && featureOn('abTests')) await recordAb(payload, ab)
      // Nobody opens a page this often: a script can't move the numbers
      if (speed.length && rateLimit(`speed:${ipOf(req)}`, 60, 10 * 60_000))
        await recordSpeed(payload, speed)
    }
  } catch (e) {
    logError('track', e)
  }
  return new Response(null, { status: 204 })
}
