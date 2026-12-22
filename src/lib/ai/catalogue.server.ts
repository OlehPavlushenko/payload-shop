// The shop's catalogue as short text lines for Claude: one line per published product —
// «- [Назва](/products/slug) 990 грн, НЕМАЄ В НАЯВНОСТІ — subtitle [розділи: …] [містить: …]». Read by the chat
// assistant (lib/chat/ai.server), the smart site search (lib/ai/search.server) and the quiz pick (lib/ai/quiz.server),
// so all know the same facts: price, stock, sections (non-brand categories) and the key actives from the product page.
// Up to WHOLE_UP_TO products the whole shop goes along; a bigger one sends the PICKED products closest to the question
// (./catalogueRank) with the list of its sections. The ranking reads the products with plain SQL
// (lib/catalog/scope.server) and keeps them RANK_TTL; prices and stock on the lines are always read fresh.
// Uses the Payload Local API and lib/db/sqlite.server.
import type { Payload } from 'payload'
import { sql } from '@payloadcms/db-sqlite'

import { scopeFromApi, scopeFromSql } from '@/lib/catalog/scope.server'
import { sqliteOf } from '@/lib/db/sqlite.server'

import { FEATURE_OPTIONS, FORM_OPTIONS, PURPOSE_OPTIONS } from '@/lib/productFilters'

import { askedRoots, rankCatalogue, type CatalogueNeed, type RankItem } from './catalogueRank'

const WHOLE_UP_TO = 300
const PICKED = 150
const RANK_TTL = 10 * 60_000

type Doc = Record<string, unknown>
const one = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')

/** The products' titles and what the page says they are for (subtitle, «Призначення»), by id. */
async function titlesOf(payload: Payload): Promise<Map<number, { title: string; sub: string }>> {
  const db = sqliteOf(payload)
  if (db) {
    try {
      const rows = await db.all<{
        id: number
        title: string | null
        sub: string | null
        purpose: string | null
      }>(
        sql`select id, title, landing_subtitle as sub, landing_purpose as purpose from products where _status = 'published' and deleted_at is null`,
      )
      return new Map(
        rows.map((r) => [r.id, { title: one(r.title), sub: `${one(r.sub)} ${one(r.purpose)}` }]),
      )
    } catch (err) {
      payload.logger.warn({ err, msg: 'AI catalogue: the SQL read failed, using the Local API' })
    }
  }
  const { docs } = await payload.find({
    collection: 'products',
    where: { _status: { equals: 'published' } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { title: true, landing: { subtitle: true, purpose: true } },
  })
  return new Map(
    docs.map((d) => [
      d.id,
      { title: one(d.title), sub: `${one(d.landing?.subtitle)} ${one(d.landing?.purpose)}` },
    ]),
  )
}

const LABELS = new Map(
  [...FORM_OPTIONS, ...PURPOSE_OPTIONS, ...FEATURE_OPTIONS].map((o) => [o.value, o.label]),
)

/** For each asked word, the products whose description has it (~60 ms a query at 10 000 products). Not for
 * three-letter ones: «сон» is inside «сонячний» and half of the shop. */
async function mentionsOf(payload: Payload, text: string): Promise<Map<string, Set<number>>> {
  const db = sqliteOf(payload)
  const asked = [...askedRoots(text)].filter(([r]) => r.length > 3).slice(0, 6)
  const found = await Promise.all(
    asked.map(async ([r, like]) => {
      // SQLite's LIKE tells Cyrillic capitals apart: inside a sentence, at its start, in a heading
      const [low, cap, up] = [like, like[0].toUpperCase() + like.slice(1), like.toUpperCase()].map(
        (x) => `%${x}%`,
      )
      try {
        const rows = db
          ? await db.all<{ id: number }>(
              sql`select id from products where _status = 'published' and deleted_at is null and (description like ${low} or description like ${cap} or description like ${up})`,
            )
          : (
              await payload.find({
                collection: 'products',
                where: {
                  and: [{ _status: { equals: 'published' } }, { description: { like } }],
                },
                pagination: false,
                depth: 0,
                overrideAccess: true,
                select: {},
              })
            ).docs
        return [r, new Set(rows.map((x) => x.id))] as const
      } catch (err) {
        payload.logger.warn({ err, msg: 'AI catalogue: the description search failed' })
        return [r, new Set<number>()] as const
      }
    }),
  )
  return new Map(found)
}

let kept: { at: number; items: Promise<RankItem[]> } | null = null

/** Every product as the ranking needs it, kept for RANK_TTL (a new product reaches the AI within that time). */
function rankItems(payload: Payload, sections: Map<number, string>): Promise<RankItem[]> {
  if (kept && Date.now() - kept.at < RANK_TTL) return kept.items
  const load = async () => {
    const [scope, titles] = await Promise.all([
      scopeFromSql(payload, undefined).then((x) => x ?? scopeFromApi(payload, undefined)),
      titlesOf(payload),
    ])
    return scope.map((p) => ({
      id: p.id,
      title: titles.get(p.id)?.title ?? '',
      subtitle: [
        titles.get(p.id)?.sub,
        ...[p.form, ...(p.purpose ?? []), ...(p.features ?? [])].map((v) => LABELS.get(v ?? '')),
      ]
        .filter(Boolean)
        .join(' '),
      sections: (p.categories ?? [])
        .map((c) => sections.get(typeof c === 'object' ? c.id : c))
        .filter((x): x is string => !!x),
      form: p.form ?? null,
      purposes: p.purpose ?? [],
      features: p.features ?? [],
      price: p.priceInUAH ?? null,
      available: !!p.enableVariants || (p.inventory ?? 0) > 0,
      rating: p.ratingAvg ?? 0,
    }))
  }
  const items = load()
  kept = { at: Date.now(), items }
  // A failed read isn't kept
  items.catch(() => {
    if (kept?.items === items) kept = null
  })
  return items
}

/** The shop's main sections by how many products they hold, for a list that isn't the whole shop. */
function sectionNames(items: RankItem[]): string {
  const n = new Map<string, number>()
  for (const p of items) for (const s of p.sections) n.set(s, (n.get(s) ?? 0) + 1)
  return [...n]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 60)
    .map(([s]) => s)
    .join(', ')
}

/** The catalogue for this question: its lines and the ids of the products in them. */
export async function catalogueLines(
  payload: Payload,
  need: CatalogueNeed,
): Promise<{ text: string; ids: number[] }> {
  const published = { _status: { equals: 'published' } } as const
  const [{ totalDocs }, { docs: cats }] = await Promise.all([
    payload.count({ collection: 'products', where: published, overrideAccess: true }),
    payload.find({
      collection: 'categories',
      depth: 0,
      pagination: false,
      overrideAccess: true,
      select: { title: true, kind: true },
    }),
  ])
  const section = new Map(cats.filter((c) => c.kind !== 'brand').map((c) => [c.id, c.title]))
  let picked: number[] | null = null
  let head = ''
  if (totalDocs > WHOLE_UP_TO) {
    const [items, mentions] = await Promise.all([
      rankItems(payload, section),
      mentionsOf(payload, need.text ?? ''),
    ])
    picked = rankCatalogue(items, need, PICKED, mentions)
    head = `(У магазині ${totalDocs} товарів; нижче — ${picked.length} найближчих до запиту й найкращі з розділів. Розділи магазину: ${sectionNames(items)})\n`
  }
  const { docs } = await payload.find({
    collection: 'products',
    where: picked ? { and: [published, { id: { in: picked.length ? picked : [-1] } }] } : published,
    limit: WHOLE_UP_TO,
    pagination: false,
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
  })
  if (picked) {
    const place = new Map(picked.map((id, i) => [id, i]))
    docs.sort((a, b) => (place.get(a.id) ?? 0) - (place.get(b.id) ?? 0))
  }
  const lines = docs.map((p) => {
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
  return { text: head + lines.join('\n'), ids: docs.map((p) => p.id) }
}
