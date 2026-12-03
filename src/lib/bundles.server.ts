// The bundle builders for pricing (server): the «Набори-конструктори» global turned into BundleDef[] (lib/bundles) —
// the allowed products resolved from the list and the category (published, without variants), the tiers cleaned.
// Used by placeOrder and GET /next/bundles. Payload Local API.
import type { Payload } from 'payload'

import { cleanTiers, type BundleDef } from './bundles'

type Builder = {
  slug?: string | null
  title?: string | null
  enabled?: boolean | null
  slots?: number | null
  category?: number | { id: number } | null
  products?: (number | { id: number })[] | null
  tiers?: { count?: number | null; percent?: number | null }[] | null
}

const idOf = (v: number | { id: number } | null | undefined) => (v && typeof v === 'object' ? v.id : (v ?? null))

export async function bundleDefs(payload: Payload): Promise<BundleDef[]> {
  const g = (await payload.findGlobal({ slug: 'bundles', depth: 0, overrideAccess: true })) as { builders?: Builder[] | null }
  const builders = (g.builders ?? []).filter((b) => b.enabled !== false && b.slug && b.title)
  const out: BundleDef[] = []
  for (const b of builders) {
    const listed = (b.products ?? []).map(idOf).filter((x): x is number => !!x)
    const cat = idOf(b.category)
    const or = [...(listed.length ? [{ id: { in: listed } }] : []), ...(cat ? [{ categories: { in: [cat] } }] : [])]
    if (!or.length) continue
    const { docs } = await payload.find({
      collection: 'products',
      where: { and: [{ _status: { equals: 'published' } }, { enableVariants: { not_equals: true } }, { or }] } as never,
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { title: true },
    })
    const tiers = cleanTiers(b.tiers)
    if (!tiers.length) continue
    out.push({ slug: b.slug!, title: b.title!, tiers, productIds: docs.map((d) => d.id), max: Math.max(2, Math.min(8, b.slots ?? 5)) })
  }
  return out
}
