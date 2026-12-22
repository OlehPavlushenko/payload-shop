// «Підбір з ШІ у квізі» (app quizAi, globals/Quiz group «ai»): after the buyer's answers Claude picks products from the
// catalogue (lib/ai/catalogue.server: price, stock, sections, actives; a big shop: those closest to the answers) and writes «чому саме вам» per product plus
// one line about the pick. The answers come as indexes into the Quiz global (the buyer's text never reaches the
// prompt). A quiz has few answer combinations, so each one is asked once and kept in memory for CACHE_MS; fresh
// combinations are limited per visitor (PER_IP_HOUR). null = show the rule-based pick (lib/quiz rankProducts).
// Uses lib/ai.server askAI / aiSettings, lib/features featureOn, lib/http.server rateLimit and the cached Quiz global.
import type { Payload } from 'payload'

import { askAI, aiSettings } from '@/lib/ai.server'
import { catalogueLines } from '@/lib/ai/catalogue.server'
import type { CatalogueNeed } from '@/lib/ai/catalogueRank'
import { featureOn } from '@/lib/features'
import { rateLimit } from '@/lib/http.server'
import { FEATURE_OPTIONS, FORM_OPTIONS, PURPOSE_OPTIONS } from '@/lib/productFilters'
import type { Quiz } from '@/payload-types'
import { getCachedGlobal } from '@/utilities/getGlobals'

export type QuizPick = { slug: string; why: string }
export type QuizAiResult = { summary: string; picks: QuizPick[] }

const CACHE_MS = 6 * 3600_000
const CACHE_MAX = 300
const PER_IP_HOUR = 10
/** Bump when the prompt changes, so the kept answers are asked again. */
const PROMPT_V = 2

const store = globalThis as unknown as {
  __quizAi?: {
    cache: Map<string, { at: number; value: QuizAiResult }>
    pending: Map<string, Promise<QuizAiResult | null>>
  }
}
const { cache, pending } = (store.__quizAi ??= { cache: new Map(), pending: new Map() })

/** Is the AI pick on for the storefront: both apps, the quiz's «ai» switch, AI enabled with a key? */
export async function quizAiOn(payload: Payload, quiz?: Quiz | null): Promise<boolean> {
  if (!featureOn('quiz') || !featureOn('quizAi')) return false
  const q = quiz ?? (await getCachedGlobal('quiz', 0)().catch(() => null))
  if (!q?.ai?.enabled) return false
  const s = await aiSettings(payload)
  return s.enabled && s.hasKey
}

const SCHEMA = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    picks: {
      type: 'array',
      items: {
        type: 'object',
        properties: { slug: { type: 'string' }, why: { type: 'string' } },
        required: ['slug', 'why'],
        additionalProperties: false,
      },
    },
  },
  required: ['summary', 'picks'],
  additionalProperties: false,
}

const labelOf = (list: { value: string; label: string }[], v: string) =>
  list.find((o) => o.value === v)?.label ?? v

/** The buyer's answers as lines «Питання — Відповідь (підказка: …)», and the strictest price limit, in hryvnias. */
function describe(
  quiz: Quiz,
  answers: number[],
): { lines: string[]; maxPrice: number | null; need: CatalogueNeed } | null {
  const qs = quiz.questions ?? []
  if (answers.length !== qs.length) return null
  let maxPrice: number | null = null
  const lines: string[] = []
  // The answers' own words too: «Суглоби» may have no filter value behind it
  const labels: string[] = []
  const chosen = { purposes: [] as string[], forms: [] as string[], features: [] as string[] }
  for (const [i, q] of qs.entries()) {
    const a = q.answers?.[answers[i]]
    if (!a) return null
    const hints = [
      ...(a.purposes ?? []).map((v) => labelOf(PURPOSE_OPTIONS, v)),
      ...(a.forms ?? []).map((v) => labelOf(FORM_OPTIONS, v)),
      ...(a.features ?? []).map((v) => labelOf(FEATURE_OPTIONS, v)),
    ]
    labels.push(a.label)
    chosen.purposes.push(...(a.purposes ?? []))
    chosen.forms.push(...(a.forms ?? []))
    chosen.features.push(...(a.features ?? []))
    if (a.maxPrice) maxPrice = maxPrice === null ? a.maxPrice : Math.min(maxPrice, a.maxPrice)
    lines.push(
      `- ${q.question} — ${a.label}${hints.length ? ` (повʼязано з: ${hints.join(', ')})` : ''}${a.maxPrice ? ` [ціна до ${a.maxPrice} грн]` : ''}`,
    )
  }
  return {
    lines,
    maxPrice,
    need: { ...chosen, text: labels.join('. '), maxPrice, buyableOnly: true },
  }
}

type FilterDoc = {
  slug?: string | null
  form?: string | null
  purpose?: string[] | null
  features?: string[] | null
}

/** The products' filter values (form, «для чого», features) as lines, the same words the answers are tied to. */
const filters = (docs: FilterDoc[]) =>
  docs
    .filter((p) => p.slug && (p.form || p.purpose?.length || p.features?.length))
    .map(
      (p) =>
        `${p.slug}: ${p.form ? labelOf(FORM_OPTIONS, p.form) : '—'}; ${(p.purpose ?? []).map((v) => labelOf(PURPOSE_OPTIONS, v)).join(', ') || '—'}; ${(p.features ?? []).map((v) => labelOf(FEATURE_OPTIONS, v)).join(', ') || '—'}`,
    )
    .join('\n')

async function ask(
  payload: Payload,
  quiz: Quiz,
  lines: string[],
  maxPrice: number | null,
  need: CatalogueNeed,
): Promise<QuizAiResult | null> {
  const count = quiz.results ?? 4
  const { text: catalogue, ids } = await catalogueLines(payload, need)
  const products = await payload.find({
    collection: 'products',
    where: { id: { in: ids.length ? ids : [-1] } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: {
      slug: true,
      priceInUAH: true,
      inventory: true,
      enableVariants: true,
      form: true,
      purpose: true,
      features: true,
    },
  })
  const note = quiz.ai?.note?.trim()
  const res = await askAI(payload, {
    task: 'quiz',
    system:
      'Ти консультант інтернет-магазину. Покупець пройшов короткий квіз; за його відповідями обери з каталогу товари, що підходять саме йому: призначення, склад (розділ «містить»), розділи, ціна. ' +
      `Поверни picks — від найкращого, рівно ${count} (менше — лише якщо підходящих менше); slug — частина адреси після /products/, лише з каталогу; товари «НЕМАЄ В НАЯВНОСТІ» не бери. ` +
      'Різні товари, що доповнюють одне одного, кращі за кілька майже однакових. Обмеження з відповідей (ціна) виконуй суворо; форму випуску й призначення бери з розділу «ФІЛЬТРИ», а коли точного збігу з формою немає — головне призначення. Аксесуари (шейкер, упаковка) не бери. ' +
      'why — одне природне речення до 110 символів, звернене до покупця на «ви», що повʼязує товар з ЙОГО відповідями й каже, що він дає (напр. «Ви обрали енергію й капсули — тут вітаміни групи B у зручній формі»); без назви товару, без «я», без емодзі. ' +
      'summary — одне коротке речення (до 120 символів) про добірку в цілому, напр. «Для енергії вдень і спокійного сну — у капсулах»; не згадуй, чого в каталозі немає чи не вказано, і не радь щось уточнювати. ' +
      'Не вигадуй властивостей, яких немає в каталозі; не обіцяй лікування хвороб.' +
      (note ? ` Порада магазину: ${note.slice(0, 600)}` : ''),
    prompt: `КАТАЛОГ\n${catalogue}\n\nФІЛЬТРИ (slug: форма; для чого; особливості)\n${filters(products.docs)}\n\nВІДПОВІДІ ПОКУПЦЯ\n${lines.join('\n')}`,
    schema: SCHEMA,
    maxTokens: 1500,
    effort: 'low',
  })
  if (!res.ok) return null
  const a = JSON.parse(res.text) as { summary?: unknown; picks?: unknown }
  // Only real, buyable products within the price limit; the model's words cut to size
  const bySlug = new Map(products.docs.map((p) => [p.slug ?? '', p]))
  const seen = new Set<string>()
  const picks = (Array.isArray(a.picks) ? a.picks : [])
    .map((x) => x as { slug?: unknown; why?: unknown })
    .filter(
      (x): x is { slug: string; why: string } =>
        typeof x.slug === 'string' && typeof x.why === 'string',
    )
    .filter((x) => {
      const p = bySlug.get(x.slug)
      if (!p || seen.has(x.slug)) return false
      if (!p.enableVariants && (p.inventory ?? 0) <= 0) return false
      if (maxPrice && (p.priceInUAH ?? 0) > maxPrice * 100) return false
      seen.add(x.slug)
      return true
    })
    .slice(0, count)
    .map((x) => ({ slug: x.slug, why: x.why.replace(/\s+/g, ' ').trim().slice(0, 160) }))
  // Fewer than two is no pick: the rules do better
  if (picks.length < Math.min(2, count)) return null
  return {
    summary: String(a.summary ?? '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 160)
      .replace(/(\d) (?=грн|₴)/g, '$1 '),
    picks,
  }
}

/** The AI pick for these answers (indexes per question), or null: off, bad answers, rate-limited, failed. */
export async function quizAiPick(
  payload: Payload,
  answers: number[],
  ip: string,
): Promise<QuizAiResult | null> {
  const quiz = await getCachedGlobal('quiz', 0)().catch(() => null)
  if (!quiz || !(await quizAiOn(payload, quiz))) return null
  const d = describe(quiz, answers)
  if (!d) return null
  // The key includes the questions' text, so an edited quiz asks again
  const key = `${PROMPT_V}|${quiz.updatedAt ?? ''}|${answers.join('.')}`
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value
  const running = pending.get(key)
  if (running) return running
  if (!rateLimit(`quiz-ai:${ip}`, PER_IP_HOUR, 3600_000)) return null

  const p = ask(payload, quiz, d.lines, d.maxPrice, d.need)
    .catch(() => null)
    .then((value) => {
      if (value) {
        if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string)
        cache.set(key, { at: Date.now(), value })
      }
      return value
    })
    .finally(() => pending.delete(key))
  pending.set(key, p)
  return p
}
