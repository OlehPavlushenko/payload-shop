// Smart site search («Розумний пошук»): a buyer's query in plain words («щось для суглобів до 1000 грн», «подарунок
// мамі для шкіри») goes to Claude with the catalogue (lib/ai/catalogue.server: price, stock, sections, actives), which
// returns the fitting products in order and one short line about the pick. Used by the /search page when the
// plain title match finds nothing or the query reads like a sentence (wantsSmartSearch). Only when «Налаштування →
// Штучний інтелект» has AI and «Розумний пошук» on. Answers are kept in memory for CACHE_MS per query (the same
// question costs once), at most PER_IP_HOUR new questions an hour per visitor; null = search as usual.
// Uses lib/ai.server askAI, lib/http.server rateLimit and the cached ai-settings global.
import type { Payload } from 'payload'

import { askAI } from '@/lib/ai.server'
import { catalogueLines } from '@/lib/ai/catalogue.server'
import { rateLimit } from '@/lib/http.server'
import { getCachedGlobal } from '@/utilities/getGlobals'

export type SmartResult = { slugs: string[]; note: string }

const CACHE_MS = 6 * 3600_000
const CACHE_MAX = 300
const PER_IP_HOUR = 15
const MAX_PRODUCTS = 12

// On globalThis so a dev reload of this module doesn't forget paid answers
const store = globalThis as unknown as {
  __smartSearch?: {
    cache: Map<string, { at: number; value: SmartResult }>
    pending: Map<string, Promise<SmartResult | null>>
  }
}
const { cache, pending } = (store.__smartSearch ??= { cache: new Map(), pending: new Map() })

const keyOf = (q: string) =>
  q
    .toLocaleLowerCase('uk')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** A query that reads like a sentence: 3+ words, or a «для / до / від / щось / подарунок…» phrase. */
export function wantsSmartSearch(q: string, plainCount: number): boolean {
  const words = keyOf(q).split(' ').filter(Boolean)
  if (!words.length || words.join('').length < 3) return false
  if (plainCount === 0) return true
  return (
    words.length >= 3 ||
    words.some((w) => ['для', 'від', 'проти', 'щось', 'що', 'подарунок', 'порадьте'].includes(w))
  )
}

/** Is the feature on (AI enabled, the key set, «Розумний пошук» ticked)? */
export async function smartSearchOn(): Promise<boolean> {
  if (!process.env.ANTHROPIC_API_KEY) return false
  const s = await getCachedGlobal('ai-settings', 0)().catch(() => null)
  return Boolean(s?.enabled && s?.smartSearch)
}

const SCHEMA = {
  type: 'object',
  properties: {
    slugs: { type: 'array', items: { type: 'string' } },
    note: { type: 'string' },
  },
  required: ['slugs', 'note'],
  additionalProperties: false,
}

async function ask(payload: Payload, q: string): Promise<SmartResult | null> {
  const { text: list } = await catalogueLines(payload, { text: q })
  const res = await askAI(payload, {
    task: 'search',
    system:
      'Ти пошук інтернет-магазину. Покупець пише запит своїми словами; обери з каталогу товари, що підходять за змістом: призначення, склад (розділ «містить»), розділи, ціна. ' +
      `Поверни slugs — частину адреси після /products/ — від найкращого, від 3 до ${MAX_PRODUCTS}; лише з каталогу. ` +
      'Якщо точного збігу немає — поверни найближчі за призначенням (напр. на «втома» — енергія, вітаміни, тонус). Порожній slugs — лише коли жорстке обмеження запиту (ціна «до 1000 грн», «без цукру») виключає все; тоді note пояснює, що є найближче. ' +
      'Обмеження з запиту виконуй суворо. Якщо запит про те, чого магазин зовсім не продає (інша тематика), — slugs порожній, а note коротко каже, що такого немає, і чим магазин займається; не пропонуй випадкові товари «за ціною». ' +
      'note — одне коротке речення українською для покупця про те, ЩО підібрано (без «я», без емодзі, до 120 символів), напр. «Для суглобів і звʼязок — до 1000 грн». У note не згадуй порядок, наявність чи ці правила. ' +
      'Не вигадуй властивостей, яких немає в каталозі; про ліки й хвороби не обіцяй лікування.',
    prompt: `КАТАЛОГ\n${list}\n\nЗАПИТ ПОКУПЦЯ: «${q}»`,
    schema: SCHEMA,
    maxTokens: 1500,
    effort: 'low',
  })
  if (!res.ok) return null
  const a = JSON.parse(res.text) as { slugs?: unknown; note?: unknown }
  const slugs = Array.isArray(a.slugs)
    ? [...new Set(a.slugs.filter((x): x is string => typeof x === 'string'))].slice(0, MAX_PRODUCTS)
    : []
  // A number stays with its «грн» on the line
  return {
    slugs,
    note: String(a.note ?? '')
      .trim()
      .slice(0, 160)
      .replace(/(\d) (?=грн|₴)/g, '$1\u00a0'),
  }
}

/** The AI pick for `q`, or null (off, over the limit, rate-limited, failed). `ip` limits fresh questions. */
export async function smartSearch(
  payload: Payload,
  q: string,
  ip: string,
): Promise<SmartResult | null> {
  const key = keyOf(q)
  if (!key || !(await smartSearchOn())) return null
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value
  const running = pending.get(key)
  if (running) return running
  if (!rateLimit(`smart-search:${ip}`, PER_IP_HOUR, 3600_000)) return null

  const p = ask(payload, q)
    .catch(() => null)
    .then((value) => {
      // A failure or a blank answer isn't remembered (the next try may work); an explained empty pick is
      if (value && (value.slugs.length || value.note)) {
        if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string)
        cache.set(key, { at: Date.now(), value })
      }
      return value
    })
    .finally(() => pending.delete(key))
  pending.set(key, p)
  return p
}
