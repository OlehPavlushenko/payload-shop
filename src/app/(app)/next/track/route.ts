// POST /next/track { events: [{ type, product? }] }: the storefront's interest events (lib/analytics), sent with
// navigator.sendBeacon; counted per day and product (lib/analytics.server record). Same-origin, bots skipped,
// at most 20 events a call. Always 204.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { record, type TrackEvent } from '@/lib/analytics.server'
import { originOf } from '@/lib/checkout/origin'

const BOT = /bot|crawl|spider|slurp|preview|lighthouse|headless/i

export async function POST(req: NextRequest): Promise<Response> {
  const from = req.headers.get('origin')
  if ((from && from !== originOf(req)) || BOT.test(req.headers.get('user-agent') ?? '')) return new Response(null, { status: 204 })
  try {
    const body = JSON.parse(await req.text()) as { events?: TrackEvent[] }
    if (Array.isArray(body.events) && body.events.length) {
      const payload = await getPayload({ config: configPromise })
      await record(payload, body.events)
    }
  } catch (e) {
    console.error('track:', (e as Error).message)
  }
  return new Response(null, { status: 204 })
}
