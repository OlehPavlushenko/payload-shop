// «Згенерувати» for the SEO fields (plugin-seo calls these on the server with the form's current data): a Google
// title (50–60 characters) and description (100–150) for products, categories, brands, blog posts and pages, built from
// what the document already says — name, brand, category, price, volume, rating, product count, its own texts.
// Every click gives a different variant (random template and lead sentence, never the value already in the field),
// so a manager clicks until the length checks are green and the text reads well. When «Налаштування → Штучний
// інтелект» is on, Claude (lib/ai.server) writes each variant from the same facts; if it is off, over the limit or
// fails, the templates answer (./templates). Also the preview URL per collection. Uses the Payload Local API and utilities/blog.
import type { GenerateDescription, GenerateTitle, GenerateURL } from '@payloadcms/plugin-seo/types'
import type { PayloadRequest, Where } from 'payload'

import { categoryPath } from '@/lib/categoryPath'
import { lexicalText } from '@/utilities/blog'
import { getServerSideURL } from '@/utilities/getURL'

import {
  choose,
  descriptionCandidates,
  DESCRIPTION,
  facts,
  site,
  TITLE,
  titleCandidates,
  type Ctx,
} from './templates'

export { DESCRIPTION, TITLE } from './templates'

type Doc = Record<string, unknown>
const str = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')
const ids = (v: unknown): (number | string)[] =>
  Array.isArray(v)
    ? v
        .map((x) => (x && typeof x === 'object' ? (x as { id: number }).id : (x as number)))
        .filter((x) => x != null)
    : []
/** Text of any Lexical states inside a document (pages keep theirs in blocks). */
export function deepText(v: unknown, out: string[] = [], depth = 0): string[] {
  if (depth > 8 || !v || typeof v !== 'object') return out
  if ('root' in (v as object)) {
    out.push(lexicalText(v as never))
    return out
  }
  for (const x of Array.isArray(v) ? v : Object.values(v)) {
    // Plain block texts too (headings, intros), not ids, URLs or slugs
    if (typeof x === 'string' && x.length >= 30 && x.includes(' ') && !/^(https?:|\/)/.test(x))
      out.push(x)
    else deepText(x, out, depth + 1)
  }
  return out
}

function sentencesOf(texts: unknown[]): string[] {
  const seen = new Set<string>()
  return (
    texts
      // Lines first: markdown headings («## Як обрати») and list marks are not sentences
      .flatMap((t) => (typeof t === 'string' ? t.split(/\n+/) : []))
      .filter((l) => !/^\s*#/.test(l))
      .map((l) => str(l.replace(/^\s*[-*•]\s+/, '').replace(/[*_`>]+/g, '')))
      .flatMap((t) => t.split(/(?<=[.!?])\s+(?=\p{Lu})/u))
      .map((s) => s.trim())
      .filter((s) => s.length >= 25 && !/^https?:/.test(s) && !seen.has(s) && seen.add(s))
      .slice(0, 8)
  )
}

async function loadCtx(args: {
  collectionConfig?: { slug: string }
  doc: unknown
  req: PayloadRequest
}): Promise<Ctx> {
  const { req } = args
  const doc = (args.doc ?? {}) as Doc
  const slug = args.collectionConfig?.slug
  const meta = (doc.meta ?? {}) as Doc
  const base = {
    name: str(doc.title),
    current: { title: str(meta.title), description: str(meta.description) },
  }

  if (slug === 'products') {
    const cats = ids(doc.categories).length
      ? (
          await req.payload.find({
            collection: 'categories',
            overrideAccess: true,
            where: { id: { in: ids(doc.categories) } },
            depth: 0,
            limit: 20,
            pagination: false,
            select: { title: true, kind: true },
            req,
          })
        ).docs
      : []
    const brand = cats.find((c) => c.kind === 'brand')?.title
    const category = (
      cats.find((c) => c.kind === 'category') ?? cats.find((c) => c.kind === 'section')
    )?.title
    const landing = (doc.landing ?? {}) as Doc
    const price =
      typeof doc.priceInUAH === 'number' && doc.priceInUAH > 0
        ? Math.round(doc.priceInUAH / 100)
        : undefined
    const count = typeof doc.ratingCount === 'number' ? doc.ratingCount : 0
    return {
      ...base,
      kind: 'product',
      brand: brand && !base.name.toLowerCase().includes(brand.toLowerCase()) ? brand : undefined,
      category,
      price,
      volume: str(landing.volume) || undefined,
      rating:
        count > 0 && typeof doc.ratingAvg === 'number' ? { avg: doc.ratingAvg, count } : undefined,
      sentences: sentencesOf([
        landing.subtitle,
        landing.purpose,
        lexicalText(doc.description as never),
      ]),
    }
  }

  if (slug === 'categories') {
    const id = doc.id as number | undefined
    let count = 0
    let minPrice: number | undefined
    if (id) {
      const where: { and: Where[] } = {
        and: [{ categories: { contains: id } }, { _status: { equals: 'published' } }],
      }
      count = (
        await req.payload.count({ collection: 'products', overrideAccess: true, where, req })
      ).totalDocs
      const cheapest = (
        await req.payload.find({
          collection: 'products',
          overrideAccess: true,
          where: { and: [...where.and, { priceInUAH: { greater_than: 0 } }] },
          sort: 'priceInUAH',
          limit: 1,
          depth: 0,
          select: { priceInUAH: true },
          req,
        })
      ).docs[0]
      if (cheapest?.priceInUAH) minPrice = Math.round(cheapest.priceInUAH / 100)
    }
    return {
      ...base,
      kind: doc.kind === 'brand' ? 'brand' : 'category',
      count,
      minPrice,
      sentences: sentencesOf([doc.description, doc.seoText]),
    }
  }

  if (slug === 'posts')
    return {
      ...base,
      kind: 'post',
      sentences: sentencesOf([doc.excerpt, lexicalText(doc.content as never)]),
    }

  // Pages: the home page names the shop's sections; the rest speak with their own block texts
  if (doc.slug === 'home') {
    const sections = (
      await req.payload.find({
        collection: 'categories',
        overrideAccess: true,
        where: { kind: { equals: 'section' } },
        sort: 'sortOrder',
        depth: 0,
        limit: 4,
        select: { title: true },
        req,
      })
    ).docs.map((c) => c.title)
    const footer = await req.payload
      .findGlobal({ slug: 'footer', overrideAccess: true, depth: 0, req })
      .catch(() => null)
    return {
      ...base,
      name: site(),
      kind: 'home',
      sections,
      sentences: sentencesOf([(footer as Doc | null)?.about, ...deepText(doc.layout)]),
    }
  }
  return { ...base, kind: 'page', sentences: sentencesOf(deepText([doc.hero, doc.layout])) }
}

/** One AI variant (lib/ai.server) when «Штучний інтелект» is on; null → the templates write it. */
async function aiWrite(
  args: { req: PayloadRequest },
  c: Ctx,
  what: 'title' | 'description',
): Promise<string | null> {
  const r = what === 'title' ? TITLE : DESCRIPTION
  const current = what === 'title' ? c.current.title : c.current.description
  const { askAI } = await import('@/lib/ai.server')
  const res = await askAI(args.req.payload, {
    task: what === 'title' ? 'seo-title' : 'seo-description',
    system:
      'Ти SEO-копірайтер українського інтернет-магазину. Пишеш живою українською мовою, без кліше, без вигаданих фактів (лише те, що є в даних), без лапок і емодзі. Відповідай лише готовим текстом, одним рядком.',
    prompt: `${facts(c)}\n\nНапиши ${what === 'title' ? 'meta title (заголовок для Google)' : 'meta description (опис для Google): що це, чим корисне, заклик купити'} довжиною ${r.min}–${r.max} символів.${current ? ` Не повторюй поточний варіант: «${current}».` : ''}`,
    maxTokens: 1500,
    userId: Number((args.req.user as { id?: number } | null)?.id) || null,
  })
  if (!res.ok) return null
  const text = res.text
    .split('\n')[0]
    .replace(/^[«"'„“]+|[»"'”]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  // A little outside the range is fine (the length checks show it); far off → the templates
  return text.length >= r.min - 10 && text.length <= r.max + 10 ? text : null
}

/** The page's facts as lines (lib/ai/writers.server feeds them to the FAQ / intro / article writers). */
export async function seoFacts(args: {
  collectionConfig?: { slug: string }
  doc: unknown
  req: PayloadRequest
}): Promise<string> {
  return facts(await loadCtx(args))
}

export const generateTitle: GenerateTitle = async (args) => {
  const c = await loadCtx(args as never)
  return (
    (await aiWrite(args as never, c, 'title')) ?? choose(titleCandidates(c), TITLE, c.current.title)
  )
}

export const generateDescription: GenerateDescription = async (args) => {
  const c = await loadCtx(args as never)
  return (
    (await aiWrite(args as never, c, 'description')) ??
    choose(descriptionCandidates(c), DESCRIPTION, c.current.description)
  )
}

/** The page's real address for the snippet preview. */
export const generateURL: GenerateURL = ({ collectionConfig, doc }) => {
  const url = getServerSideURL()
  const d = (doc ?? {}) as Doc
  const slug = str(d.slug)
  if (!slug) return url
  switch (collectionConfig?.slug) {
    case 'products':
      return `${url}/products/${slug}`
    case 'posts':
      return `${url}/blog/${slug}`
    case 'categories':
      return `${url}${categoryPath(slug, d.kind as never)}`
    default:
      return slug === 'home' ? url : `${url}/${slug}`
  }
}
