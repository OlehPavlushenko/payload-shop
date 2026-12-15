// The shop's catalogue as short text lines for Claude: one line per published product —
// «- [Назва](/products/slug) 990 грн, НЕМАЄ В НАЯВНОСТІ — subtitle [розділи: …] [містить: …]». Read by the chat
// assistant (lib/chat/ai.server) and the smart site search (lib/ai/search.server), so both know the same facts:
// price, stock, sections (non-brand categories) and the key actives from the product page. Uses the Payload Local API.
import type { Payload } from 'payload'

type Doc = Record<string, unknown>
const one = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')

export async function catalogueLines(payload: Payload): Promise<string> {
  const [{ docs }, { docs: cats }] = await Promise.all([
    payload.find({
      collection: 'products',
      where: { _status: { equals: 'published' } },
      limit: 300,
      depth: 0,
      sort: 'title',
      overrideAccess: true,
      select: {
        title: true,
        slug: true,
        priceInUAH: true,
        inventory: true,
        enableVariants: true,
        landing: true,
        categories: true,
      },
    }),
    payload.find({
      collection: 'categories',
      limit: 500,
      depth: 0,
      pagination: false,
      overrideAccess: true,
      select: { title: true, kind: true },
    }),
  ])
  const section = new Map(cats.filter((c) => c.kind !== 'brand').map((c) => [c.id, c.title]))
  return docs
    .map((p) => {
      const l = (p.landing ?? {}) as Doc
      const actives = Array.isArray(l.actives)
        ? (l.actives as Doc[])
            .map((a) => one(a.name))
            .filter(Boolean)
            .slice(0, 5)
            .join(', ')
        : ''
      const sections = (p.categories ?? [])
        .map((c) => section.get(typeof c === 'object' && c ? c.id : (c as number)))
        .filter(Boolean)
        .slice(0, 4)
        .join(', ')
      const out = !p.enableVariants && typeof p.inventory === 'number' && p.inventory <= 0
      return (
        `- [${p.title}](/products/${p.slug}) ${Math.round((p.priceInUAH ?? 0) / 100)} грн${out ? ', НЕМАЄ В НАЯВНОСТІ' : ''}` +
        `${one(l.subtitle) ? ` — ${one(l.subtitle)}` : ''}${sections ? ` [розділи: ${sections}]` : ''}${actives ? ` [містить: ${actives}]` : ''}`
      )
    })
    .join('\n')
}
