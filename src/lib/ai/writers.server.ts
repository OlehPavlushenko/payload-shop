// AI writers for search («ШІ-пошук»: Google's AI answers quote short, factual answers): suggested questions and
// answers for a product or a category and a category's short answer-style intro (blog articles: ./article.server).
// All of them write only from the shop's data (lib/seo/generate.server seoFacts + the product's description blocks
// and specs) and never publish: the FAQ and the intro go into the form for a person to read and save.
// Also: a draft reply to a buyer's review (into «Відповідь магазину», for a person to read) and a product description
// written into the product's draft («Основне → Опис»; the published card changes only when someone publishes).
// Uses lib/ai.server askAI (model, limit and spend from «Штучний інтелект»), the Payload Local API, richtext-lexical
// convertHTMLToLexical + jsdom for the description.
import { convertHTMLToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'
import { JSDOM } from 'jsdom'
import type { PayloadRequest } from 'payload'

import { words } from '@/features/words'
import { askAI } from '@/lib/ai.server'
import { seoFacts } from '@/lib/seo/generate.server'
import { lexicalText } from '@/utilities/blog'
import { productContentFeatures } from '@/collections/Products/features'

type Doc = Record<string, unknown>
export const str = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')
const rows = (v: unknown, key = 'text') =>
  Array.isArray(v) ? v.map((r) => str((r as Doc)?.[key])).filter(Boolean) : []

export const RULES =
  'Пиши живою українською мовою, просто і конкретно. Використовуй ЛИШЕ факти з даних магазину; чого немає в даних — не вигадуй (ні цифр, ні досліджень, ні гарантій). ' +
  `${words.aiRule} Без емодзі. ` +
  'Пиши від імені магазину прямо покупцю («NMN — це…», «Приймайте по 1 капсулі…»), а не переказом («в описі вказано», «за даними сторінки», «виробник стверджує»).'

/** The product's description blocks and specs as extra fact lines. */
function productExtras(d: Doc): string {
  const l = (d.landing ?? {}) as Doc
  const specs = Array.isArray(d.specs)
    ? (d.specs as Doc[])
        .filter((s) => str(s.value))
        .map((s) => `${str(s.name)}: ${str(s.value)} ${str(s.unit)}`.trim())
    : []
  const parts: [string, string[]][] = [
    ['Переваги', rows(l.benefits)],
    ['Як приймати', rows(l.usage)],
    [
      'Активні компоненти',
      Array.isArray(l.actives)
        ? (l.actives as Doc[]).map((a) => [str(a.name), str(a.text)].filter(Boolean).join(' — '))
        : [],
    ],
    ['Склад', rows(l.composition)],
    ['Результат', rows(l.results)],
    ['Не містить', rows(l.freeFrom)],
    ['Важливо знати', rows(l.cautions)],
    ['Зберігання', rows(l.storage)],
    ['Характеристики', specs],
  ]
  return parts
    .filter(([, v]) => v.length)
    .map(([k, v]) => `${k}: ${v.join('; ')}`.slice(0, 900))
    .join('\n')
}

async function load(
  req: PayloadRequest,
  collection: 'products' | 'categories',
  id: number,
): Promise<Doc> {
  return (await req.payload.findByID({
    collection,
    id,
    depth: 0,
    draft: true,
    overrideAccess: true,
  })) as unknown as Doc
}

/** A category's facts plus its products (names and prices) for the FAQ and the intro. */
async function categoryFacts(req: PayloadRequest, d: Doc): Promise<string> {
  const base = await seoFacts({ collectionConfig: { slug: 'categories' }, doc: d, req })
  const products = await req.payload.find({
    collection: 'products',
    where: { and: [{ categories: { contains: d.id } }, { _status: { equals: 'published' } }] },
    limit: 30,
    depth: 0,
    select: { title: true, priceInUAH: true },
    overrideAccess: true,
  })
  const list = products.docs.map(
    (p) => `${p.title}${p.priceInUAH ? ` — ${Math.round(p.priceInUAH / 100)} грн` : ''}`,
  )
  return list.length ? `${base}\nТовари розділу: ${list.join('; ')}` : base
}

const FAQ_SCHEMA = {
  type: 'object',
  properties: {
    items: {
      type: 'array',
      items: {
        type: 'object',
        properties: { question: { type: 'string' }, answer: { type: 'string' } },
        required: ['question', 'answer'],
        additionalProperties: false,
      },
    },
  },
  required: ['items'],
  additionalProperties: false,
}

export type FaqItem = { question: string; answer: string }

/** 5–6 questions buyers ask, each answered in 2–3 sentences from the data; skips the questions already there. */
export async function suggestFaq(
  req: PayloadRequest,
  collection: 'products' | 'categories',
  id: number,
): Promise<FaqItem[]> {
  const d = await load(req, collection, id)
  const facts =
    collection === 'products'
      ? `${await seoFacts({ collectionConfig: { slug: 'products' }, doc: d, req })}\n${productExtras(d)}`
      : await categoryFacts(req, d)
  const existing = rows(d.faq, 'question')
  const res = await askAI(req.payload, {
    task: 'faq',
    system: `Ти пишеш блок «Питання та відповіді» для сторінки українського інтернет-магазину. ${RULES}`,
    prompt:
      `${facts}\n\n` +
      `Склади 6 питань, які покупці справді ставлять у Google про ${collection === 'products' ? 'цей товар' : 'товари цього розділу'} (як приймати, кому підходить, склад, чим відрізняється, скільки вистачає, доставка тощо — лише те, на що є відповідь у даних). ` +
      'Питання — як люди питають у пошуку. Відповідь — 2–3 речення: перше речення прямо відповідає на питання, далі деталі. ' +
      'Якщо дані суперечать одне одному (різні цифри) — не став питання про це. Про ціну й доставку не питай: вони є на сторінці.' +
      (existing.length ? ` Ці питання вже є, не повторюй їх: ${existing.join(' | ')}` : ''),
    schema: FAQ_SCHEMA,
    maxTokens: 6000,
    effort: 'medium',
    userId: Number(req.user?.id) || null,
  })
  if (!res.ok) throw new Error(res.reason)
  const items = (JSON.parse(res.text) as { items: FaqItem[] }).items
  return items
    .map((i) => ({ question: str(i.question), answer: str(i.answer) }))
    .filter((i) => i.question && i.answer)
    .slice(0, 8)
}

/** A category's «Короткий опис» as a direct answer: what the section is and how to choose, 2–3 sentences. */
export async function writeIntro(req: PayloadRequest, id: number): Promise<string> {
  const d = await load(req, 'categories', id)
  const res = await askAI(req.payload, {
    task: 'intro',
    system: `Ти пишеш короткий вступ до розділу українського інтернет-магазину, який Google може взяти як готову відповідь. ${RULES}`,
    prompt:
      `${await categoryFacts(req, d)}\n\n` +
      `Напиши 2–3 речення (до 300 символів): перше — що це за ${d.kind === 'brand' ? 'бренд' : 'розділ'} і кому підходить, далі — як вибрати або чим відрізняються товари. Без заклику «купуйте». Лише текст.`,
    maxTokens: 1500,
    userId: Number(req.user?.id) || null,
  })
  if (!res.ok) throw new Error(res.reason)
  return res.text.replace(/\s+/g, ' ').trim()
}

/** A draft of the shop's reply to a review: thanks for a good one (with a tip from the product's facts when it fits),
 *  for a poor one — sorry, what the shop can do, and how to reach it; no refunds or gifts promised. */
export async function writeReviewReply(req: PayloadRequest, id: number): Promise<string> {
  const { payload } = req
  const r = (await payload.findByID({
    collection: 'reviews',
    id,
    depth: 0,
    overrideAccess: true,
  })) as unknown as Doc
  const productId = typeof r.product === 'object' && r.product ? (r.product as Doc).id : r.product
  const product = productId
    ? ((await payload
        .findByID({
          collection: 'products',
          id: productId as number,
          depth: 0,
          overrideAccess: true,
        })
        .catch(() => null)) as unknown as Doc | null)
    : null
  const footer = await payload.findGlobal({ slug: 'footer', depth: 0, overrideAccess: true })
  const c = footer.contacts ?? {}
  const contacts = [c.phone, c.email].filter(Boolean).join(', ')
  const facts = product
    ? `Товар: ${str(product.title)}\n${productExtras(product)}`.slice(0, 2500)
    : 'Відгук про магазин загалом.'
  const site = process.env.SITE_NAME || 'Магазин'
  const res = await askAI(payload, {
    task: 'review-reply',
    system:
      `Ти відповідаєш на відгуки покупців від імені українського інтернет-магазину ${site}. ${RULES} ` +
      'Тон теплий і людський, без канцеляриту й шаблонних «Дякуємо за ваш відгук!» на початку. Не обіцяй повернення грошей, знижок, подарунків чи компенсацій — це вирішує менеджер.',
    prompt:
      `${facts}\n\nВідгук (${Number(r.rating) || 0} з 5) від ${str(r.name) || 'покупця'}:\n«${str(r.text).slice(0, 2000)}»\n` +
      (contacts ? `Контакти магазину: ${contacts}. Також є чат на сайті.\n` : 'На сайті є чат.\n') +
      '\nНапиши відповідь магазину 2–4 реченнями, звертаючись на імʼя. Якщо оцінка 4–5 — подякуй за конкретне, що покупець відзначив, і за доречності дай одну корисну пораду з даних товару. ' +
      'Якщо 1–3 — визнай проблему без виправдань, запропонуй розібратися й скажи, як звʼязатися (контакти вище або чат). Оцінку цифрами не згадуй. Лише текст відповіді.',
    maxTokens: 1500,
    userId: Number(req.user?.id) || null,
  })
  if (!res.ok) throw new Error(res.reason)
  return res.text.replace(/[ \t]+\n/g, '\n').trim()
}

/** The product's description (Основне → Опис) from its saved facts, written into the product's draft. */
export async function writeProductDescription(req: PayloadRequest, id: number): Promise<void> {
  const { payload } = req
  const d = await load(req, 'products', id)
  const facts = `${await seoFacts({ collectionConfig: { slug: 'products' }, doc: d, req })}\n${productExtras(d)}`
  const current = lexicalText(d.description as never).slice(0, 3000)
  const res = await askAI(payload, {
    task: 'description',
    system: `Ти пишеш описи товарів для українського інтернет-магазину. ${RULES}`,
    prompt:
      `${facts}\n` +
      (current ? `\nТеперішній опис (візьми з нього факти, перепиши краще):\n${current}\n` : '') +
      '\nНапиши опис товару 150–250 слів у html (лише теги p, h3, ul, li, strong): перший абзац — що це і кому підходить; ' +
      'далі <h3>Чому варто спробувати</h3> зі списком 3–5 конкретних переваг із даних; за наявності даних — <h3>Як приймати</h3> (або «Як використовувати») коротким абзацом чи списком. ' +
      'Без назви товару як заголовка, без ціни й доставки. Лише html.',
    maxTokens: 4000,
    userId: Number(req.user?.id) || null,
  })
  if (!res.ok) throw new Error(res.reason)
  const html = res.text.replace(/^```(?:html)?\s*|\s*```$/g, '').trim()
  const editorConfig = await editorConfigFactory.fromFeatures({
    config: payload.config,
    features: ({ rootFeatures }) => productContentFeatures(rootFeatures),
  })
  const description = convertHTMLToLexical({ editorConfig, html, JSDOM })
  await payload.update({
    collection: 'products',
    id,
    draft: true,
    overrideAccess: true,
    req,
    data: { description: description as never },
  })
}
