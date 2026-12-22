// The AI assistant in the site chat («AI-помічник», Footer global → contact button → chat). After each buyer message
// answerWithAI() reads the thread and the shop's own data and answers in 1–4 sentences, or hands the conversation to
// a manager (order status, returns, complaints, anything not in the data). What it knows, in this order:
//   1. «База знань» (collections/ChatKnowledge): the shop's own answers — all of them while there are few, else the
//      ones whose words match the conversation and the product (pickKnowledge); they win over everything else;
//   2. the product the buyer writes from: purpose, how to take, actives, composition, cautions, «Вистачає на», its
//      FAQ, the rating and a few approved reviews;
//   3. delivery and payment (carriers, payment types, the cash-on-delivery prepayment and limit, the free delivery sum, the «Доставка й оплата» page), contacts
//      and working hours;
//   4. the catalogue (lib/ai/catalogue.server: names, prices, stock, sections, actives, links;
//      a big shop: the products closest to the buyer's last messages).
// It steps back for good once a human manager has written in the thread, answers at most MAX_ANSWERS times per thread,
// and only when «Налаштування → Штучний інтелект» is on; the chat may use its own model there («Модель для чату»).
// tryAssistant() is the same answer for the admin page «Навчання помічника» (a question, maybe a product; nothing is
// sent anywhere) plus which entries it used. Links are written as [Назва](/products/slug); components/Chat/ChatWindow
// renders them. Uses the Payload Local API, lib/ai.server and lib/checkout/options.
import type { Payload } from 'payload'

import type { ChatThread } from '@/payload-types'
import { aiSettings, askAI } from '@/lib/ai.server'
import { catalogueLines } from '@/lib/ai/catalogue.server'
import { codFacts } from '@/lib/checkout/codGuard'
import { codSettingsOf } from '@/lib/checkout/codGuard.server'
import { CARRIERS, PAYMENTS } from '@/lib/checkout/options'
import { AI_NAME } from './kit'

const MAX_ANSWERS = 8
/** Up to this many entries the whole base goes along; above it — the best matches. */
const ALL_KNOWLEDGE_UP_TO = 80
const PICKED = 30

type Doc = Record<string, unknown>
type Turn = { from: string; text: string; by?: string | null }
const one = (v: unknown) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')

/** Plain strings of a page's blocks (Lexical text and plain fields), not ids or URLs. */
function textsOf(v: unknown, out: string[] = [], depth = 0): string[] {
  if (depth > 10 || v == null) return out
  if (typeof v === 'string') {
    const s = one(v)
    if (s.length > 15 && !/^(https?:|\/|[a-f0-9-]{20,}$)/.test(s)) out.push(s)
    return out
  }
  if (typeof v !== 'object') return out
  for (const [k, x] of Object.entries(v as Doc))
    if (!['id', 'blockType', 'type', 'format', 'url', 'slug', 'version', 'direction'].includes(k))
      textsOf(x, out, depth + 1)
  return out
}

async function shopFacts(payload: Payload): Promise<string> {
  const [footer, settings, page] = await Promise.all([
    payload.findGlobal({ slug: 'footer', depth: 0, overrideAccess: true }),
    payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true }),
    payload
      .find({
        collection: 'pages',
        where: { slug: { equals: 'delivery-and-payment' } },
        depth: 0,
        limit: 1,
        overrideAccess: true,
      })
      .then((r) => r.docs[0]),
  ])
  const c = footer.contacts ?? {}
  const carriers = (settings.carriers ?? []).map((x) => CARRIERS[x]?.label).filter(Boolean)
  const payments = (settings.payments ?? []).map((x) => PAYMENTS[x]?.label).filter(Boolean)
  const lines = [
    `Магазин: ${process.env.SITE_NAME || 'Магазин'}. ${one(footer.about)}`,
    carriers.length && `Доставка: ${carriers.join(', ')} — по всій Україні.`,
    settings.freeShippingFrom && `Безкоштовна доставка від ${settings.freeShippingFrom} грн.`,
    payments.length && `Оплата: ${payments.join('; ')}.`,
    settings.payments?.includes('cod') && codFacts(codSettingsOf(settings)),
    (c.phone || c.email) && `Контакти: ${[c.phone, c.email].filter(Boolean).join(', ')}.`,
    c.hours && `Години роботи: ${c.hours}.`,
    page &&
      `Сторінка «Доставка й оплата» (/delivery-and-payment): ${textsOf(
        (page as unknown as Doc).layout,
      )
        .join(' ')
        .slice(0, 2500)}`,
  ]
  return lines.filter(Boolean).join('\n')
}

type ProductRef = { id?: number | null; title?: string | null }

async function findProduct(payload: Payload, ref: ProductRef): Promise<Doc | null> {
  if (!ref.id && !ref.title) return null
  // Published only: a product not on the site yet keeps its draft in the main row (lib/drafts.server)
  const { docs } = await payload.find({
    collection: 'products',
    where: {
      and: [
        { _status: { equals: 'published' } },
        ref.id ? { id: { equals: ref.id } } : { title: { equals: ref.title } },
      ],
    },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return (docs[0] as unknown as Doc) ?? null
}

/** The product the buyer writes from: what the product page says, its rating and a few approved reviews. */
async function productFacts(payload: Payload, p: Doc | null): Promise<string> {
  if (!p) return ''
  const l = (p.landing ?? {}) as Doc
  const rows = (v: unknown) =>
    Array.isArray(v)
      ? v
          .map((r) => one((r as Doc).text))
          .filter(Boolean)
          .join('; ')
      : ''
  const faq = Array.isArray(p.faq)
    ? (p.faq as Doc[]).map((f) => `${one(f.question)} — ${one(f.answer)}`).join(' | ')
    : ''
  const actives = Array.isArray(l.actives)
    ? (l.actives as Doc[])
        .map((a) => [one(a.name), one(a.text).slice(0, 160)].filter(Boolean).join(': '))
        .filter(Boolean)
        .join('; ')
    : ''
  const reviews = (
    await payload.find({
      collection: 'reviews',
      where: { and: [{ product: { equals: p.id } }, { status: { equals: 'approved' } }] },
      sort: '-createdAt',
      limit: 4,
      depth: 0,
      overrideAccess: true,
      select: { rating: true, text: true },
    })
  ).docs
  const out = !p.enableVariants && typeof p.inventory === 'number' && p.inventory <= 0
  return [
    `Покупець пише зі сторінки товару «${one(p.title)}» (/products/${p.slug}), ${Math.round(Number(p.priceInUAH ?? 0) / 100)} грн${out ? ', зараз немає в наявності' : ''}.`,
    one(l.subtitle) && `Коротко: ${one(l.subtitle)}`,
    one(l.volume) && `Обʼєм / фасування: ${one(l.volume)}`,
    one(l.supply) && `Вистачає на: ${one(l.supply)}`,
    one(l.purpose) && `Для чого: ${one(l.purpose)}`,
    rows(l.benefits) && `Переваги: ${rows(l.benefits)}`,
    rows(l.usage) && `Як приймати: ${rows(l.usage)}`,
    actives && `Активні компоненти: ${actives}`,
    rows(l.composition) && `Склад: ${rows(l.composition)}`,
    rows(l.freeFrom) && `Не містить: ${rows(l.freeFrom)}`,
    rows(l.cautions) && `Важливо: ${rows(l.cautions)}`,
    rows(l.storage) && `Зберігання: ${rows(l.storage)}`,
    faq && `Питання й відповіді: ${faq}`,
    Number(p.ratingCount) > 0 && `Оцінка покупців: ${p.ratingAvg} з 5 (${p.ratingCount} відгуків).`,
    reviews.length &&
      `Відгуки: ${reviews.map((r) => `«${one(r.text).slice(0, 200)}» (${r.rating}/5)`).join(' ')}`,
  ]
    .filter(Boolean)
    .join('\n')
    .slice(0, 5000)
}

// ── «База знань» ──
export type KnowledgeEntry = {
  id: number
  question: string
  answer: string
  product: number | null
  productTitle: string
}

async function knowledge(payload: Payload): Promise<KnowledgeEntry[]> {
  const { docs } = await payload.find({
    collection: 'chat-knowledge',
    where: { active: { equals: true } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    sort: '-updatedAt',
    select: { question: true, answer: true, product: true },
  })
  const ids = [
    ...new Set(
      docs
        .map((d) => (typeof d.product === 'object' && d.product ? d.product.id : d.product))
        .filter((x): x is number => typeof x === 'number'),
    ),
  ]
  const titles = ids.length
    ? new Map(
        (
          await payload.find({
            collection: 'products',
            where: { id: { in: ids } },
            pagination: false,
            depth: 0,
            overrideAccess: true,
            select: { title: true },
          })
        ).docs.map((p) => [p.id, p.title]),
      )
    : new Map<number, string>()
  return docs.map((d) => {
    const product = typeof d.product === 'object' && d.product ? d.product.id : (d.product ?? null)
    return {
      id: d.id,
      question: d.question,
      answer: d.answer,
      product,
      productTitle: (product && titles.get(product)) || '',
    }
  })
}

/** Word stems (first 5 letters of words ≥ 3): «повернути», «повернення» and «повернуть» meet. */
const stems = (s: string) =>
  new Set((s.toLowerCase().match(/[\p{L}\d]{3,}/gu) ?? []).map((w) => w.slice(0, 5)))

/** The entries for this conversation: all while the base is small, else the best word matches and the product's own. */
export function pickKnowledge(
  entries: KnowledgeEntry[],
  query: string,
  productId: number | null,
  all = ALL_KNOWLEDGE_UP_TO,
): KnowledgeEntry[] {
  const q = stems(query)
  const scored = entries
    .map((e) => {
      let score = 0
      for (const s of stems(`${e.question} ${e.productTitle}`)) if (q.has(s)) score += 2
      for (const s of stems(e.answer)) if (q.has(s)) score += 0.5
      if (productId && e.product === productId) score += 3
      return { e, score }
    })
    // An entry about another product only when its words match
    .filter((x) => !(x.e.product && x.e.product !== productId && x.score < 2))
  if (entries.length <= all) return scored.map((x) => x.e)
  return scored
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, PICKED)
    .map((x) => x.e)
}

const knowledgeText = (list: KnowledgeEntry[]) =>
  list
    .map(
      (e) =>
        `[${e.id}]${e.productTitle ? ` (про «${e.productTitle}»)` : ''} Питання: ${one(e.question)}\nВідповідь: ${e.answer.trim()}`,
    )
    .join('\n\n')

// ── The answer ──
const SCHEMA = {
  type: 'object',
  properties: {
    answer: { type: 'string' },
    handoff: { type: 'boolean' },
    used: { type: 'array', items: { type: 'integer' } },
  },
  required: ['answer', 'handoff', 'used'],
  additionalProperties: false,
}

const SYSTEM =
  `Ти ${AI_NAME} інтернет-магазину в чаті на сайті. Відповідаєш українською (або мовою покупця), по-людськи, як уважний консультант магазину: 1–4 речення, без канцеляриту й емодзі. ` +
  'Використовуй ЛИШЕ дані нижче. Порядок довіри: БАЗА ЗНАНЬ (відповіді самого магазину) → ТОВАР НА СТОРІНЦІ → ДАНІ МАГАЗИНУ → КАТАЛОГ. ' +
  'Якщо в базі знань є відповідь на це питання (навіть сформульоване інакше) — відповідай за нею, не змінюючи фактів, і впиши її номер у used; інакше used — порожній. ' +
  'Умови оплати й доставки з ДАНИХ МАГАЗИНУ (передоплата, ліміти, суми) — чинні налаштування: якщо база знань про них мовчить або каже інакше, відповідай за ДАНИМИ МАГАЗИНУ. Питають про накладений платіж — одразу скажи про передоплату, якщо вона є. ' +
  'Товари називай посиланням [Назва](/products/slug) — лише з каталогу, назву не повторюй поруч із посиланням; ціни — з каталогу. Підбираючи товар, запропонуй 1–3 варіанти й коротко поясни, чому саме вони. ' +
  'Якщо питання розмите — постав одне уточнювальне питання. Не вигадуй складу, термінів доставки чи акцій, яких немає в даних. ' +
  'Не став діагнозів і не обіцяй лікування; про ліки, вагітність, хвороби — порадь лікаря. ' +
  'handoff=true, якщо питання про конкретне замовлення, оплату, що не пройшла, повернення (якщо в базі знань немає відповіді), скаргу, оптову ціну, знижку на домовленість, або відповіді немає в даних — тоді answer: коротко, що питання передано менеджеру і він відповість тут. Інакше handoff=false.'

type Reply =
  | {
      ok: true
      text: string
      handoff: boolean
      used: number[]
      picked: KnowledgeEntry[]
      model: string
      usd: number
    }
  | { ok: false; reason: string; picked: KnowledgeEntry[] }

async function reply(
  payload: Payload,
  turns: Turn[],
  product: ProductRef,
  userId: number | null,
): Promise<Reply> {
  // The newest first: its price limit and words lead the catalogue's ranking
  const buyerWords = turns
    .filter((m) => m.from === 'buyer')
    .slice(-3)
    .map((m) => m.text)
    .reverse()
    .join('. ')
  const page = findProduct(payload, product)
  const [facts, { text: list }, base, p, settings] = await Promise.all([
    shopFacts(payload),
    page.then((x) => catalogueLines(payload, { text: `${buyerWords}. ${one(x?.title)}` })),
    knowledge(payload),
    page,
    aiSettings(payload),
  ])
  const picked = pickKnowledge(base, `${buyerWords} ${one(p?.title)}`, (p?.id as number) ?? null)
  const productText = await productFacts(payload, p)
  const transcript = turns
    .slice(-12)
    .map(
      (m) =>
        `${m.from === 'buyer' ? 'Покупець' : m.from === 'system' ? 'Система' : m.by || 'Менеджер'}: ${m.text}`,
    )
    .join('\n')

  const res = await askAI(payload, {
    task: 'chat',
    system: SYSTEM,
    prompt:
      (picked.length ? `БАЗА ЗНАНЬ\n${knowledgeText(picked)}\n\n` : '') +
      (productText ? `ТОВАР НА СТОРІНЦІ\n${productText}\n\n` : '') +
      `ДАНІ МАГАЗИНУ\n${facts}\n\nКАТАЛОГ\n${list}\n\nРОЗМОВА\n${transcript}\n\nНапиши наступну відповідь покупцю.`,
    schema: SCHEMA,
    maxTokens: 3000,
    effort: 'low',
    model: settings.chatModel,
    userId,
  })
  if (!res.ok) return { ok: false, reason: res.reason, picked }
  const a = JSON.parse(res.text) as { answer: string; handoff: boolean; used?: number[] }
  const text = String(a.answer ?? '')
    .trim()
    .slice(0, 1200)
  if (!text) return { ok: false, reason: 'Порожня відповідь', picked }
  const known = new Set(picked.map((e) => e.id))
  return {
    ok: true,
    text,
    handoff: Boolean(a.handoff),
    used: (a.used ?? []).filter((id) => known.has(id)),
    picked,
    model: res.model,
    usd: res.usd,
  }
}

export async function answerWithAI(
  payload: Payload,
  thread: ChatThread,
): Promise<{ text: string; handoff: boolean } | null> {
  const msgs = thread.messages ?? []
  // The last word that isn't the shop's own note: at night the first message is followed by «Зараз ми не на звʼязку…»,
  // and the assistant must still answer it (it used to stay silent exactly when nobody else could reply)
  const last = msgs.filter((m) => m.from !== 'system').at(-1)
  if (!last || last.from !== 'buyer') return null
  // A person has taken over, or the assistant has said enough here
  if (msgs.some((m) => m.from === 'manager' && m.by !== AI_NAME)) return null
  if (msgs.filter((m) => m.by === AI_NAME).length >= MAX_ANSWERS) return null
  const r = await reply(payload, msgs, { title: thread.productTitle }, null)
  // Why it kept silent (AI off, no key, the month's limit…) goes to the log, not nowhere
  if (!r.ok) payload.logger.warn(`chat AI did not answer thread ${thread.id}: ${r.reason}`)
  return r.ok ? { text: r.text, handoff: r.handoff } : null
}

export type TryResult = {
  answer: { text: string; handoff: boolean; model: string; usd: number } | null
  reason: string | null
  used: { id: number; question: string }[]
  /** What the assistant was given from the base (all of it while small). */
  picked: number
  total: number
}

/** «Навчання помічника»: the answer a buyer would get to this question (on this product's page), sent nowhere. */
export async function tryAssistant(
  payload: Payload,
  question: string,
  productId: number | null,
  userId: number | null,
): Promise<TryResult> {
  const r = await reply(payload, [{ from: 'buyer', text: question }], { id: productId }, userId)
  const total = await payload
    .count({
      collection: 'chat-knowledge',
      where: { active: { equals: true } },
      overrideAccess: true,
    })
    .then((c) => c.totalDocs)
  if (!r.ok) {
    // Without the AI: the entries that match the question best, so the page still shows what the base has
    const best = pickKnowledge(r.picked, question, productId, 0).slice(0, 3)
    return {
      answer: null,
      reason: r.reason,
      used: best.map((e) => ({ id: e.id, question: e.question })),
      picked: r.picked.length,
      total,
    }
  }
  const byId = new Map(r.picked.map((e) => [e.id, e]))
  return {
    answer: { text: r.text, handoff: r.handoff, model: r.model, usd: r.usd },
    reason: null,
    used: r.used.map((id) => ({ id, question: byId.get(id)!.question })),
    picked: r.picked.length,
    total,
  }
}
