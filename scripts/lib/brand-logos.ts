// Brand logos into the brand categories: the theme's «Бренди» blocks (on pages and category layouts) carry a logo
// and a link /brands/<slug> per brand; the brand category's own «Зображення» gets that logo when it is empty, so
// everything that shows a brand (the filters' brand tiles, cards) has it in one place. Re-runnable; used by
// scripts/import-loyalty-theme.ts. Payload Local API.
import type { Payload, RequestContext } from 'payload'

type Item = { logo?: number | { id: number } | null; url?: string | null }
type Block = { blockType?: string; items?: Item[] | null }

export async function applyBrandLogos(payload: Payload, context: RequestContext) {
  const logos = new Map<string, number>()
  const collect = (layout: unknown) => {
    for (const b of (Array.isArray(layout) ? layout : []) as Block[]) {
      if (b.blockType !== 'brands') continue
      for (const it of b.items ?? []) {
        const slug = /^\/brands\/([a-z0-9-]+)/.exec(it.url ?? '')?.[1]
        const id = typeof it.logo === 'object' ? it.logo?.id : it.logo
        if (slug && id && !logos.has(slug)) logos.set(slug, id)
      }
    }
  }
  const [{ docs: pages }, { docs: cats }] = await Promise.all([
    payload.find({ collection: 'pages', pagination: false, depth: 0, select: { layout: true } }),
    payload.find({
      collection: 'categories',
      pagination: false,
      depth: 0,
      select: { slug: true, kind: true, image: true, layout: true },
    }),
  ])
  for (const p of pages) collect(p.layout)
  for (const c of cats) collect((c as { layout?: unknown }).layout)

  let set = 0
  for (const c of cats) {
    if (c.kind !== 'brand' || c.image || !c.slug) continue
    const logo = logos.get(c.slug)
    if (!logo) continue
    await payload.update({ collection: 'categories', id: c.id, data: { image: logo }, context })
    set++
  }
  return set
}
