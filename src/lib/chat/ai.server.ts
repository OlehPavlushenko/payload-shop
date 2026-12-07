// The AI assistant in the site chat («AI-помічник», Footer global → contact button → chat). After each buyer message
// answerWithAI() reads the thread and the shop's own data — the catalogue (names, prices, in stock or not, what's
// inside, links), the product the buyer was looking at, delivery and payment (carriers, payment types, the free
// delivery sum, the «Доставка й оплата» page), contacts and working hours — and answers in 1–4 sentences, or hands
// the conversation to a manager (order status, returns, complaints, anything not in the data). It steps back for
// good once a human manager has written in the thread, answers at most MAX_ANSWERS times per thread, and only when
// «Налаштування → Штучний інтелект» is on (model, limit and spend there; lib/ai.server). Links are written as
// [Назва](/products/slug); components/Chat/ChatWindow renders them. Uses the Payload Local API and lib/checkout/options.
import type { Payload } from 'payload'

import type { ChatThread } from '@/payload-types'
import { askAI } from '@/lib/ai.server'
import { CARRIERS, PAYMENTS } from '@/lib/checkout/options'

export const AI_NAME = 'AI-помічник'
const MAX_ANSWERS = 8

type Doc = Record<string, unknown>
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
  for (const [k, x] of Object.entries(v as Doc)) if (!['id', 'blockType', 'type', 'format', 'url', 'slug', 'version', 'direction'].includes(k)) textsOf(x, out, depth + 1)
  return out
}

async function shopFacts(payload: Payload): Promise<string> {
  const [footer, settings, page] = await Promise.all([
    payload.findGlobal({ slug: 'footer', depth: 0, overrideAccess: true }),
    payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true }),
    payload.find({ collection: 'pages', where: { slug: { equals: 'delivery-and-payment' } }, depth: 0, limit: 1, overrideAccess: true }).then((r) => r.docs[0]),
  ])
  const c = footer.contacts ?? {}
  const carriers = (settings.carriers ?? []).map((x) => CARRIERS[x]?.label).filter(Boolean)
  const payments = (settings.payments ?? []).map((x) => PAYMENTS[x]?.label).filter(Boolean)
  const lines = [
    `Магазин: ${process.env.SITE_NAME || 'Магазин'}. ${one(footer.about)}`,
    carriers.length && `Доставка: ${carriers.join(', ')} — по всій Україні.`,
    settings.freeShippingFrom && `Безкоштовна доставка від ${settings.freeShippingFrom} грн.`,
    payments.length && `Оплата: ${payments.join('; ')}.`,
    (c.phone || c.email) && `Контакти: ${[c.phone, c.email].filter(Boolean).join(', ')}.`,
    c.hours && `Години роботи: ${c.hours}.`,
    page && `Сторінка «Доставка й оплата» (/delivery-and-payment): ${textsOf((page as unknown as Doc).layout).join(' ').slice(0, 2500)}`,
  ]
  return lines.filter(Boolean).join('\n')
}

async function catalogue(payload: Payload): Promise<string> {
  const { docs } = await payload.find({
    collection: 'products',
    where: { _status: { equals: 'published' } },
    limit: 200,
    depth: 0,
    sort: 'title',
    overrideAccess: true,
    select: { title: true, slug: true, priceInUAH: true, inventory: true, enableVariants: true, landing: true },
  })
  return docs
    .map((p) => {
      const l = (p.landing ?? {}) as Doc
      const actives = Array.isArray(l.actives) ? (l.actives as Doc[]).map((a) => one(a.name)).filter(Boolean).slice(0, 5).join(', ') : ''
      const out = !p.enableVariants && typeof p.inventory === 'number' && p.inventory <= 0
      return `- [${p.title}](/products/${p.slug}) ${Math.round((p.priceInUAH ?? 0) / 100)} грн${out ? ', НЕМАЄ В НАЯВНОСТІ' : ''}${one(l.subtitle) ? ` — ${one(l.subtitle)}` : ''}${actives ? ` [містить: ${actives}]` : ''}`
    })
    .join('\n')
}

/** The product the buyer opened the chat on: its description blocks for detailed questions. */
async function productFacts(payload: Payload, title?: string | null): Promise<string> {
  if (!title) return ''
  const p = (await payload.find({ collection: 'products', where: { title: { equals: title } }, limit: 1, depth: 0, overrideAccess: true })).docs[0] as unknown as Doc | undefined
  if (!p) return ''
  const l = (p.landing ?? {}) as Doc
  const rows = (v: unknown) => (Array.isArray(v) ? v.map((r) => one((r as Doc).text)).filter(Boolean).join('; ') : '')
  const faq = Array.isArray(p.faq) ? (p.faq as Doc[]).map((f) => `${one(f.question)} — ${one(f.answer)}`).join(' | ') : ''
  return [
    `Покупець пише зі сторінки товару «${title}» (/products/${p.slug}).`,
    one(l.purpose) && `Для чого: ${one(l.purpose)}`,
    rows(l.usage) && `Як приймати: ${rows(l.usage)}`,
    rows(l.composition) && `Склад: ${rows(l.composition)}`,
    rows(l.cautions) && `Важливо: ${rows(l.cautions)}`,
    faq && `Питання й відповіді: ${faq}`,
  ]
    .filter(Boolean)
    .join('\n')
    .slice(0, 3500)
}

const SCHEMA = {
  type: 'object',
  properties: {
    answer: { type: 'string' },
    handoff: { type: 'boolean' },
  },
  required: ['answer', 'handoff'],
  additionalProperties: false,
}

export async function answerWithAI(payload: Payload, thread: ChatThread): Promise<{ text: string; handoff: boolean } | null> {
  const msgs = thread.messages ?? []
  const last = msgs[msgs.length - 1]
  if (!last || last.from !== 'buyer') return null
  // A person has taken over, or the assistant has said enough here
  if (msgs.some((m) => m.from === 'manager' && m.by !== AI_NAME)) return null
  if (msgs.filter((m) => m.by === AI_NAME).length >= MAX_ANSWERS) return null

  const [facts, list, product] = await Promise.all([shopFacts(payload), catalogue(payload), productFacts(payload, thread.productTitle)])
  const transcript = msgs
    .slice(-12)
    .map((m) => `${m.from === 'buyer' ? 'Покупець' : m.from === 'system' ? 'Система' : m.by || 'Менеджер'}: ${m.text}`)
    .join('\n')

  const res = await askAI(payload, {
    task: 'chat',
    system:
      `Ти ${AI_NAME} інтернет-магазину в чаті на сайті. Відповідаєш українською (або мовою покупця), коротко: 1–4 речення, по-людськи, без канцеляриту й емодзі. ` +
      'Використовуй ЛИШЕ дані магазину нижче. Товари називай посиланням у форматі [Назва](/products/slug) — лише з каталогу. Ціни — з каталогу. ' +
      'Не став діагнозів і не обіцяй лікування; про ліки, вагітність, хвороби — порадь лікаря. ' +
      'handoff=true, якщо питання про конкретне замовлення, оплату, що не пройшла, повернення, скаргу, оптову ціну, знижку на домовленість, або відповіді немає в даних — тоді answer: коротко, що питання передано менеджеру і він відповість тут. Інакше handoff=false.',
    prompt: `ДАНІ МАГАЗИНУ\n${facts}\n\nКАТАЛОГ\n${list}\n${product ? `\nТОВАР НА СТОРІНЦІ\n${product}\n` : ''}\nРОЗМОВА\n${transcript}\n\nНапиши наступну відповідь покупцю.`,
    schema: SCHEMA,
    maxTokens: 3000,
    effort: 'low',
  })
  if (!res.ok) return null
  const a = JSON.parse(res.text) as { answer: string; handoff: boolean }
  const text = String(a.answer ?? '').trim().slice(0, 1200)
  return text ? { text, handoff: Boolean(a.handoff) } : null
}
