// Honest social proof from real orders only (no invented counters): per product, how many pieces were bought in
// the last 7 days (orders not cancelled / refunded) and the city most of those orders went to. Thresholds come
// from the Promo global («Соціальний доказ»): a product shows «Купили N разів за тиждень» from minWeek pieces, and
// «Найбільше замовлень з міста X» when at least minCity orders went to that city. Cached (tag `social-proof`,
// dropped when an order is placed or changed — collections/Orders hook — and every 15 minutes anyway). Server only;
// Payload Local API, next/cache.
import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import type { OrderLine } from '@/lib/checkout/placeOrder.server'

export type ProofEntry = { week: number; city?: string }
export type SocialProof = Record<number, ProofEntry>

export const SOCIAL_PROOF_TAG = 'social-proof'

// «м. Київ, Київська обл.» → «Київ»
const cityName = (raw?: string | null) =>
  (raw ?? '')
    .replace(/^\s*(м\.|с\.|смт\.?|сел\.)\s*/i, '')
    .split(',')[0]
    .trim()

export const getSocialProof = unstable_cache(
  async (): Promise<SocialProof> => {
    const payload = await getPayload({ config: configPromise })
    const promo = await payload.findGlobal({ slug: 'promo', depth: 0 })
    const s = (promo as { socialProof?: { enabled?: boolean | null; minWeek?: number | null; minCity?: number | null } }).socialProof
    if (s?.enabled === false) return {}
    const minWeek = Math.max(1, s?.minWeek ?? 3)
    const minCity = Math.max(1, s?.minCity ?? 2)

    const since = new Date(Date.now() - 7 * 86400_000).toISOString()
    const { docs } = await payload.find({
      collection: 'orders',
      where: { and: [{ createdAt: { greater_than_equal: since } }, { status: { not_in: ['cancelled', 'refunded'] } }] },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { lines: true, delivery: true },
    })

    const pieces = new Map<number, number>()
    const cities = new Map<number, Map<string, number>>()
    for (const o of docs) {
      const city = cityName(o.delivery?.city)
      const seen = new Set<number>()
      for (const l of (o.lines ?? []) as OrderLine[]) {
        pieces.set(l.product, (pieces.get(l.product) ?? 0) + (l.quantity ?? 1))
        // A city counts orders (not pieces): one order with 3 pieces is one buyer there
        if (city && !seen.has(l.product)) {
          const m = cities.get(l.product) ?? new Map<string, number>()
          m.set(city, (m.get(city) ?? 0) + 1)
          cities.set(l.product, m)
        }
        seen.add(l.product)
      }
    }

    const out: SocialProof = {}
    for (const [id, week] of pieces) {
      if (week < minWeek) continue
      const top = [...(cities.get(id) ?? new Map()).entries()].sort((a, b) => b[1] - a[1])[0]
      out[id] = { week, ...(top && top[1] >= minCity ? { city: top[0] } : {}) }
    }
    return out
  },
  ['social-proof'],
  { tags: [SOCIAL_PROOF_TAG], revalidate: 900 },
)
