// Rewrites weak Google descriptions (meta.description) of products, categories / brands and pages with the shop's own
// SEO generator (lib/seo/generate.server — Claude when «Штучний інтелект» is on and outside calls are allowed, else
// its templates). Weak = empty, cut with «…», shorter than 70 or longer than 160 characters, or the same text as
// another document. Published products and pages only (drafts are left alone).
// Two steps, so saving never runs with outside calls on (the saves' hooks may notify Telegram / Merchant / IndexNow):
//   1. generate (no saves, only the AI calls) → a JSON file of { collection, id, slug, was, next }:
//        SEO_OUT=data/seo-new.json JOBS_OFF=1 PAYLOAD_PUSH=false pnpm payload run scripts/seo-regenerate.ts
//   2. read the file, then save it with outside calls off:
//        SEO_APPLY=data/seo-new.json OUTBOUND_OFF=1 JOBS_OFF=1 PAYLOAD_PUSH=false pnpm payload run scripts/seo-regenerate.ts
// Neither: a dry run printing «was → new». Claude writes from the page's facts (seoFacts) with up to 4 tries to land in
// 100–160 characters (the admin button takes one try and falls back to templates when the length is off); the
// generator's own answer (templates under OUTBOUND_OFF=1) only when all four miss.
import { readFileSync, writeFileSync } from 'node:fs'

import config from '@payload-config'
import { createLocalReq, getPayload } from 'payload'

import { askAI } from '@/lib/ai.server'
import { DESCRIPTION, generateDescription, seoFacts } from '@/lib/seo/generate.server'

// `payload run` keeps the script's own arguments to itself: the files come in the environment
const out = process.env.SEO_OUT
const applyFile = process.env.SEO_APPLY

const payload = await getPayload({ config })

type Doc = { id: number; title?: string; slug?: string; meta?: Record<string, unknown> | null }
type Change = { collection: Slug; id: number; slug?: string; was: string; next: string }
const COLLECTIONS = ['products', 'categories', 'pages'] as const
type Slug = (typeof COLLECTIONS)[number]

const descOf = (d: Doc) =>
  typeof d.meta?.description === 'string' ? d.meta.description.replace(/\s+/g, ' ').trim() : ''

if (applyFile) {
  const changes = JSON.parse(readFileSync(applyFile, 'utf8')) as Change[]
  let saved = 0
  for (const c of changes) {
    const d = (await payload.findByID({
      collection: c.collection,
      id: c.id,
      overrideAccess: true,
      depth: 0,
      disableErrors: true,
    })) as Doc | null
    // Someone edited it since the file was made → leave theirs
    if (!d || descOf(d) !== c.was) {
      console.log(`skip ${c.collection}/${c.slug ?? c.id}: changed meanwhile`)
      continue
    }
    await payload.update({
      collection: c.collection,
      id: c.id,
      overrideAccess: true,
      depth: 0,
      data: { meta: { ...(d.meta ?? {}), description: c.next } } as never,
      // The pages' revalidate hook needs the Next server; the running shop refreshes on its own (ISR) and on restart
      context: { seoRegenerate: true, disableRevalidate: true },
    })
    saved++
  }
  console.log(`saved: ${saved} of ${changes.length}`)
  process.exit(0)
}

const req = await createLocalReq({}, payload)

/** Claude's description from the page's facts, retried with the length it missed by; null after 4 misses. */
async function aiDescription(collection: Slug, doc: Doc, was: string): Promise<string | null> {
  const facts = await seoFacts({ collectionConfig: { slug: collection }, doc, req })
  let hint = ''
  const tries: string[] = []
  for (let i = 0; i < 4; i++) {
    const res = await askAI(payload, {
      task: 'seo-description',
      system:
        'Ти SEO-копірайтер українського інтернет-магазину. Пишеш живою українською мовою, без кліше, без вигаданих фактів (лише те, що є в даних), без лапок і емодзі. Відповідай лише готовим текстом, одним рядком.',
      prompt: `${facts}\n\nНапиши meta description (опис для Google): що це, чим корисне, заклик купити. Довжина ${DESCRIPTION.min}–${DESCRIPTION.max} символів, цілими реченнями.${was ? ` Не повторюй поточний варіант: «${was}».` : ''}${hint}`,
      maxTokens: 1500,
      userId: null,
    })
    if (!res.ok) return null
    // The longest line: a short lead-in («Ось варіант:») must not win over the text itself
    const text = res.text
      .split('\n')
      .map((l) =>
        l
          .replace(/^[«"'„“]+|[»"'”]+$/g, '')
          .replace(/\s+/g, ' ')
          .trim(),
      )
      .sort((a, b) => b.length - a.length)[0]
    if (!text) continue
    if (text.length >= DESCRIPTION.min && text.length <= DESCRIPTION.max + 10) return text
    tries.push(text)
    hint = ` Попередній варіант мав ${text.length} символів — ${text.length > DESCRIPTION.max ? 'скороти' : 'доповни'} до ${DESCRIPTION.min}–${DESCRIPTION.max}.`
  }
  console.log(`  (missed: ${tries.map((t) => t.length).join(', ')})`)
  // Closest miss up to 170 characters (Google cuts the rest) beats a template
  const near = tries
    .filter((t) => t.length >= 80 && t.length <= 170)
    .sort((a, b) => Math.abs(a.length - 155) - Math.abs(b.length - 155))[0]
  return near ?? null
}
const changes: Change[] = []
for (const collection of COLLECTIONS) {
  const { docs } = (await payload.find({
    collection,
    overrideAccess: true,
    depth: 0,
    limit: 1000,
    pagination: false,
    ...(collection === 'categories' ? {} : { where: { _status: { equals: 'published' } } }),
  })) as unknown as { docs: Doc[] }
  const seen = new Map<string, number>()
  for (const d of docs) {
    const t = descOf(d)
    if (t) seen.set(t, (seen.get(t) ?? 0) + 1)
  }
  const weak = docs.filter((d) => {
    const t = descOf(d)
    return !t || t.includes('…') || t.length < 70 || t.length > 160 || (seen.get(t) ?? 0) > 1
  })
  console.log(`\n== ${collection}: ${weak.length} of ${docs.length} weak`)
  for (const d of weak) {
    const was = descOf(d)
    const ai = await aiDescription(collection, d, was)
    const next =
      ai ??
      (await generateDescription({ collectionConfig: { slug: collection }, doc: d, req } as never))
    if (!next || next === was) continue
    console.log(
      `- ${d.slug ?? d.id}${ai ? '' : ' [шаблон]'}\n    was (${was.length}): ${was || '—'}\n    new (${next.length}): ${next}`,
    )
    changes.push({ collection, id: d.id, slug: d.slug, was, next })
  }
}
if (out) writeFileSync(out, JSON.stringify(changes, null, 2))
console.log(`\n${out ? `written to ${out}` : 'dry run'}: ${changes.length}`)
process.exit(0)
