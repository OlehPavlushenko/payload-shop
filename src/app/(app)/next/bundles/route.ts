// GET /next/bundles — the bundle builders' rules for the browser (lib/bundles BundleDef[]: slug, title, tiers,
// allowed product ids, slots), so the cart drawer and the checkout count a set's discount the same way the order
// will. Cached for a minute. Uses lib/bundles.server.
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { bundleDefs } from '@/lib/bundles.server'
import { markCounted } from '@/lib/discounts/positions'

export async function GET(): Promise<Response> {
  const payload = await getPayload({ config: configPromise })
  const defs = await bundleDefs(payload).catch(() => [])
  return Response.json(markCounted(defs), { headers: { 'Cache-Control': 'public, max-age=60' } })
}
