// Rewrites weak Google descriptions (meta.description) or titles (meta.title, SEO_FIELD=title) of products, categories /
// brands and pages (SEO_COLLECTIONS=categories,… to narrow) with the shop's own SEO generator (lib/seo/generate.server —
// Claude when «Штучний інтелект» is on and outside calls are allowed, else its templates). Weak description = empty, cut
// with «…», shorter than 70 or longer than 160 characters, or the same as another document's; weak title = empty,
// shorter than 30 or longer than 65, or a repeat. Published products and pages only; one with a pending unpublished
// draft is skipped on save (saving over it would turn the document into a draft).
// Two steps, so saving never runs with outside calls on (the saves' hooks may notify Telegram / Merchant / IndexNow):
//   1. generate (no saves, only the AI calls) → a JSON file of { collection, id, slug, was, next }:
//        SEO_OUT=data/seo-new.json JOBS_OFF=1 PAYLOAD_PUSH=false pnpm payload run scripts/seo-regenerate.ts
//   2. read the file, then save it with outside calls off:
//        SEO_APPLY=data/seo-new.json OUTBOUND_OFF=1 JOBS_OFF=1 PAYLOAD_PUSH=false pnpm payload run scripts/seo-regenerate.ts
// Neither: a dry run printing «was → new». Claude writes from the page's facts (seoFacts) with up to 4 tries to land in
// the length (descriptions 100–160, titles 45–60; the admin button takes one try and falls back to templates when the
// length is off); the closest miss, then the generator's own answer (templates under OUTBOUND_OFF=1).
import { readFileSync, writeFileSync } from 'node:fs'

import config from '@payload-config'
import { createLocalReq, getPayload } from 'payload'

import { askAI } from '@/lib/ai.server'
import { NOINDEX_PAGES } from '@/lib/noindexPages'
import {
  DESCRIPTION,
  generateDescription,
  generateTitle,
  seoFacts,
} from '@/lib/seo/generate.server'

// `payload run` keeps the script's own arguments to itself: the files come in the environment
const out = process.env.SEO_OUT
const applyFile = process.env.SEO_APPLY
const field: 'title' | 'description' = process.env.SEO_FIELD === 'title' ? 'title' : 'description'
const SPEC = {
  description: {
    range: DESCRIPTION,
    accept: { min: DESCRIPTION.min, max: DESCRIPTION.max + 10 },
    near: { min: 80, max: 170, aim: 155 },
    weak: (t: string) => !t || t.includes('…') || t.length < 70 || t.length > 160,
    ask: 'meta description (опис для Google): що це, чим корисне, заклик купити',
    task: 'seo-description' as const,
    generate: generateDescription,
  },
  title: {
    range: { min: 45, max: 60 },
    accept: { min: 40, max: 62 },
    near: { min: 30, max: 65, aim: 55 },
    weak: (t: string) => !t || t.length < 30 || t.length > 65,
    ask: 'meta title (заголовок для Google): назва й головне про сторінку, без назви магазину',
    task: 'seo-title' as const,
    generate: generateTitle,
  },
}[field]

const payload = await getPayload({ config })

type Doc = { id: number; title?: string; slug?: string; meta?: Record<string, unknown> | null }
type Change = {
  collection: Slug
  id: number
  slug?: string
  field?: 'title' | 'description'
  was: string
  next: string
}
const ALL = ['products', 'categories', 'pages'] as const
type Slug = (typeof ALL)[number]
const COLLECTIONS = process.env.SEO_COLLECTIONS
  ? ALL.filter((c) => process.env.SEO_COLLECTIONS!.split(',').includes(c))
  : ALL

const valueOf = (d: Doc, f: 'title' | 'description' = field) =>
  typeof d.meta?.[f] === 'string' ? (d.meta[f] as string).replace(/\s+/g, ' ').trim() : ''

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
    const f = c.field ?? 'description'
    if (!d || valueOf(d, f) !== c.was) {
      console.log(`skip ${c.collection}/${c.slug ?? c.id}: changed meanwhile`)
      continue
    }
    // A pending (unpublished) draft: saving would make the document a draft (2026-12-16 the home page) → by hand
    if (c.collection !== 'categories') {
      const latest = (await payload.findByID({
        collection: c.collection,
        id: c.id,
        overrideAccess: true,
        depth: 0,
        draft: true,
        disableErrors: true,
      })) as { _status?: string } | null
      if (latest?._status === 'draft') {
        console.log(
          `skip ${c.collection}/${c.slug ?? c.id}: has an unpublished draft — set it in the admin`,
        )
        continue
      }
    }
    await payload.update({
      collection: c.collection,
      id: c.id,
      overrideAccess: true,
      depth: 0,
      data: { meta: { ...(d.meta ?? {}), [f]: c.next } } as never,
      // The pages' revalidate hook needs the Next server; the running shop refreshes on its own (ISR) and on restart
      context: { seoRegenerate: true, disableRevalidate: true },
    })
    saved++
  }
  console.log(`saved: ${saved} of ${changes.length}`)
  process.exit(0)
}

const req = await createLocalReq({}, payload)

/** Claude's text from the page's facts, retried with the length it missed by; the closest miss or null. */
async function aiWrite(collection: Slug, doc: Doc, was: string): Promise<string | null> {
  const facts = await seoFacts({ collectionConfig: { slug: collection }, doc, req })
  let hint = ''
  const tries: string[] = []
  for (let i = 0; i < 4; i++) {
    const res = await askAI(payload, {
      task: SPEC.task,
      system:
        'Ти SEO-копірайтер українського інтернет-магазину. Пишеш живою українською мовою, без кліше, без вигаданих фактів (лише те, що є в даних), без лапок і емодзі. Відповідай лише готовим текстом, одним рядком.',
      prompt: `${facts}\n\nНапиши ${SPEC.ask}. Довжина ${SPEC.range.min}–${SPEC.range.max} символів${field === 'description' ? ', цілими реченнями' : ''}.${was ? ` Не повторюй поточний варіант: «${was}».` : ''}${hint}`,
      maxTokens: 1500,
      userId: null,
    })
    if (!res.ok) return null
    // The longest line: a short lead-in («Ось варіант:») must not win over the text itself, and a note about the
    // text («Перевірка довжини: 58 символів») is never the text
    const text = res.text
      .split('\n')
      .filter((l) => !/символ|довжин|варіант:/i.test(l))
      .map((l) =>
        l
          .replace(/^[«"'„“]+|[»"'”]+$/g, '')
          .replace(/\s+/g, ' ')
          .trim(),
      )
      .sort((a, b) => b.length - a.length)[0]
    if (!text) continue
    if (text.length >= SPEC.accept.min && text.length <= SPEC.accept.max) return text
    tries.push(text)
    hint = ` Попередній варіант мав ${text.length} символів — ${text.length > SPEC.range.max ? 'скороти' : 'доповни'} до ${SPEC.range.min}–${SPEC.range.max}.`
  }
  console.log(`  (missed: ${tries.map((t) => t.length).join(', ')})`)
  // The closest miss (Google cuts the rest) beats a template
  const { min, max, aim } = SPEC.near
  const near = tries
    .filter((t) => t.length >= min && t.length <= max)
    .sort((a, b) => Math.abs(a.length - aim) - Math.abs(b.length - aim))[0]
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
    const t = valueOf(d)
    if (t) seen.set(t, (seen.get(t) ?? 0) + 1)
  }
  const weak = docs.filter((d) => {
    // Service pages are noindex: no Google text needed
    if (collection === 'pages' && NOINDEX_PAGES.includes(d.slug ?? '')) return false
    const t = valueOf(d)
    return SPEC.weak(t) || (seen.get(t) ?? 0) > 1
  })
  console.log(`\n== ${collection} ${field}: ${weak.length} of ${docs.length} weak`)
  for (const d of weak) {
    const was = valueOf(d)
    const ai = await aiWrite(collection, d, was)
    const next =
      ai ?? (await SPEC.generate({ collectionConfig: { slug: collection }, doc: d, req } as never))
    if (!next || next === was) continue
    console.log(
      `- ${d.slug ?? d.id}${ai ? '' : ' [шаблон]'}\n    was (${was.length}): ${was || '—'}\n    new (${next.length}): ${next}`,
    )
    changes.push({ collection, id: d.id, slug: d.slug, field, was, next })
  }
}
if (out) writeFileSync(out, JSON.stringify(changes, null, 2))
console.log(`\n${out ? `written to ${out}` : 'dry run'}: ${changes.length}`)
process.exit(0)
