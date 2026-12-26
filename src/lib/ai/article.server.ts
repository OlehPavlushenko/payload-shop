// A blog article written by Claude from a topic: «a short answer first, then the details», with links to the shop's own
// products, a «Товари» block (up to 3 of them) before the summary and the SEO texts. Always a draft: a person reads
// and publishes. composeArticle() returns the post's fields; writeArticle() puts them into an existing post (the button
// «Написати чернетку», POST /api/globals/ai-settings/article); lib/blog/plan.server creates a new post from them.
// A link Claude made up (not from the list we gave) becomes plain text.
// Uses lib/ai.server askAI, ./writers.server RULES, richtext-lexical convertHTMLToLexical + jsdom, Posts/features.
import { randomBytes } from 'node:crypto'

import { convertHTMLToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import { JSDOM } from 'jsdom'
import type { Payload, PayloadRequest } from 'payload'

import { postContentFeatures } from '@/collections/Posts/features'
import { askAI, REFUSED } from '@/lib/ai.server'
import { mentions } from '@/lib/blog/mentions'
import { categoryPath } from '@/lib/categoryPath'
import type { Post } from '@/payload-types'
import { lexicalText } from '@/utilities/blog'

import { RULES, str } from './writers.server'

type Doc = Record<string, unknown>

const ARTICLE_SCHEMA = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    excerpt: { type: 'string' },
    html: { type: 'string' },
    tags: { type: 'array', items: { type: 'string' } },
    metaTitle: { type: 'string' },
    metaDescription: { type: 'string' },
  },
  required: ['title', 'excerpt', 'html', 'tags', 'metaTitle', 'metaDescription'],
  additionalProperties: false,
}

/** What the shop sells, as lines for a prompt: up to 120 products and the catalogue's sections, with their addresses. */
export async function catalogueLines(payload: Payload) {
  const [products, categories] = await Promise.all([
    payload.find({
      collection: 'products',
      where: { _status: { equals: 'published' } },
      limit: 120,
      depth: 0,
      select: { title: true, slug: true, priceInUAH: true, landing: true, description: true },
      sort: 'title',
      overrideAccess: true,
    }),
    payload.find({
      collection: 'categories',
      where: { kind: { in: ['section', 'category'] } },
      limit: 60,
      depth: 0,
      select: { title: true, slug: true, kind: true },
      overrideAccess: true,
    }),
  ])
  const lines = products.docs.map((p) => {
    const l = (p.landing ?? {}) as Doc
    // Key actives, so «a product with NMN» is found by what's inside, not only by its name
    const actives = Array.isArray(l.actives)
      ? (l.actives as Doc[])
          .map((a) => str(a.name))
          .filter(Boolean)
          .slice(0, 6)
          .join(', ')
      : ''
    // What it is and what is inside: from the name alone Claude guessed a set's contents (and guessed wrong)
    const about = str(lexicalText(p.description as never)).slice(0, 300)
    return `- ${p.title} (${Math.round((p.priceInUAH ?? 0) / 100)} грн): /products/${p.slug}${str(l.subtitle) ? ` — ${str(l.subtitle)}` : ''}${actives ? ` [містить: ${actives}]` : ''}${about ? `. ${about}` : ''}`
  })
  const sections = categories.docs.map((c) => ({
    id: c.id,
    title: c.title,
    path: categoryPath(c.slug as string, c.kind),
  }))
  return {
    catalogue: lines.join('\n'),
    sections,
    idBySlug: new Map(products.docs.map((p) => [String(p.slug), p.id])),
  }
}

/** Keeps the links whose address is in `known`; any other becomes its own text. */
export function keepKnownLinks(html: string, known: Set<string>): string {
  return html.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (all, attrs: string, text: string) => {
    const href = /href\s*=\s*["']([^"']*)["']/i.exec(attrs)?.[1]?.replace(/\/$/, '')
    return href && known.has(href) ? `<a href="${href}">${text}</a>` : text
  })
}

type LexicalNode = { type?: string; tag?: string; [k: string]: unknown }

/** The «Товари» block with these products, placed before the last h2 (the summary), else at the end. */
export function withProducts(content: { root: { children: LexicalNode[] } }, products: number[]) {
  if (!products.length) return content
  const children = [...content.root.children]
  const at = children.findLastIndex((n) => n.type === 'heading' && n.tag === 'h2')
  children.splice(at > 0 ? at : children.length, 0, {
    type: 'block',
    version: 2,
    format: '',
    fields: {
      id: randomBytes(12).toString('hex'),
      blockName: '',
      blockType: 'articleProducts',
      heading: 'Товари зі статті',
      products,
    },
  })
  return { ...content, root: { ...content.root, children } }
}

/** The article wasn't written, in a manager's words. `topic`: the topic is to blame (refused, too long), so trying it
 *  again brings the same. */
export class ArticleError extends Error {
  constructor(
    message: string,
    readonly topic = false,
  ) {
    super(message)
  }
}

export type Composed = Pick<Post, 'title' | 'excerpt' | 'content'> & {
  tags: string[]
  meta: { title: string; description: string }
}

/** Asks Claude for the article about `topic` (with the manager's `note`); throws with a manager's words on a refusal. */
export async function composeArticle(
  payload: Payload,
  { topic, note, userId }: { topic: string; note?: string | null; userId?: number | null },
): Promise<Composed> {
  const [{ catalogue, sections, idBySlug }, tagged] = await Promise.all([
    catalogueLines(payload),
    payload.find({
      collection: 'posts',
      where: { _status: { equals: 'published' } },
      sort: '-publishedAt',
      limit: 100,
      depth: 0,
      select: { tags: true },
      overrideAccess: true,
    }),
  ])
  const tags = [...new Set(tagged.docs.flatMap((d) => d.tags ?? []))].slice(0, 20)
  const site = process.env.SITE_NAME || 'Магазин'

  const res = await askAI(payload, {
    task: 'article',
    system: `Ти пишеш статті для блогу українського інтернет-магазину ${site}. ${RULES} Загальновідомі факти можна, але без точних цифр, яких не знаєш напевно. Не пиши, що в товарі чогось немає, якщо в даних це прямо не сказано: опис у переліку скорочений. Якщо назва й опис товару розходяться — не порівнюй їх і не згадуй про це. Ніколи не критикуй товари, назви чи сторінки магазину.`,
    prompt:
      `Тема / питання читача: «${topic}»\n` +
      (note ? `Що врахувати: ${note}\n` : '') +
      `\nТовари магазину (назва, ціна, адреса):\n${catalogue}\n\nРозділи каталогу:\n${sections.map((s) => `- ${s.title}: ${s.path}`).join('\n')}\n\n` +
      'Напиши статтю 700–1000 слів. Структура: на початку абзац із прямою відповіддю на питання в 2–3 реченнях; далі 3–5 розділів із заголовками <h2> (можна <h3>), списки <ul>/<ol> де доречно; ' +
      'наприкінці <h2>Коротко</h2> з 3–4 пунктами. Згадай 2–4 товари магазину, які справді підходять до теми (дивись і на назву, і на «містить»), посиланнями <a href="/products/...">назва</a> (лише з переліку); не пиши, чого в магазині немає. ' +
      'Ціни в тексті не називай: вони змінюються, а стаття лишається. ' +
      'html — лише теги h2, h3, p, ul, ol, li, strong, a, без h1 і без заголовка статті. title — заголовок статті (як питання або відповідь). excerpt — 1–2 речення для списку статей. ' +
      (tags.length
        ? `tags — 1–2 теми лише з цього переліку, які підходять (або порожньо): ${tags.join(', ')}. `
        : 'tags — порожній список. ') +
      'metaTitle — 50–60 символів, metaDescription — 120–150 символів.',
    schema: ARTICLE_SCHEMA,
    maxTokens: 12000,
    effort: 'medium',
    userId: userId ?? null,
  })
  if (!res.ok) throw new ArticleError(res.reason, res.reason === REFUSED)
  let a: {
    title: string
    excerpt: string
    html: string
    tags: string[]
    metaTitle: string
    metaDescription: string
  }
  try {
    a = JSON.parse(res.text)
  } catch {
    throw new ArticleError('Claude не дописав статтю до кінця', true)
  }
  const known = new Set([
    ...[...idBySlug.keys()].map((s) => `/products/${s}`),
    ...sections.map((s) => s.path),
  ])
  const editorConfig = await editorConfigFactory.fromFeatures({
    config: payload.config,
    features: ({ rootFeatures }) => postContentFeatures(rootFeatures),
  })
  const content = convertHTMLToLexical({
    editorConfig,
    html: keepKnownLinks(a.html, known),
    JSDOM,
  })
  const products = mentions(content)
    .slugs.flatMap((s) => idBySlug.get(s) ?? [])
    .slice(0, 3)
  return {
    title: str(a.title) || topic,
    excerpt: str(a.excerpt),
    content: withProducts(content as never, products) as never,
    tags: a.tags.filter((t) => tags.includes(t)).slice(0, 2),
    meta: { title: str(a.metaTitle), description: str(a.metaDescription) },
  }
}

/** Writes the blog post `id` as a draft answering `topic`; its own title and tags stay when it has them. */
export async function writeArticle(
  req: PayloadRequest,
  id: number,
  topic: string,
): Promise<{ title: string }> {
  const { payload } = req
  const a = await composeArticle(payload, { topic, userId: Number(req.user?.id) || null })
  const current = await payload.findByID({
    collection: 'posts',
    id,
    depth: 0,
    draft: true,
    overrideAccess: true,
  })
  const title = str(current.title) || a.title
  await payload.update({
    collection: 'posts',
    id,
    draft: true,
    overrideAccess: true,
    req,
    data: {
      title,
      excerpt: a.excerpt,
      content: a.content,
      ...(current.tags?.length ? {} : { tags: a.tags }),
      meta: { ...current.meta, ...a.meta },
    },
  })
  return { title }
}
