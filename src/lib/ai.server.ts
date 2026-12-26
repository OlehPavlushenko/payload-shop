// The shop's one door to Claude (server only: the ANTHROPIC_API_KEY never leaves the server). askAI() reads the
// «Штучний інтелект» global (on/off, model, monthly limit in $), refuses when AI is off, the key is missing, the
// month's spend has reached the limit or outside calls are off (OUTBOUND_OFF in tests; a demo shop that sends nothing
// may still have AI with AI_ALLOWED=1), otherwise calls the Messages
// API with the chosen model (or the call's own, e.g. the chat's «Модель для чату») and writes a row to «Журнал ШІ» (ai-usage: task, model, tokens, cost) — refusals and
// errors too, so the owner sees what happened. aiSpend() sums that log for the admin panel.
// Opus and Sonnet calls carry the server-side refusal fallback (another model answers if one declines).
// Uses @anthropic-ai/sdk, the Payload Local API, lib/ai/models (prices) and lib/notify.server (outboundOff).
import Anthropic from '@anthropic-ai/sdk'
import type { Payload } from 'payload'

import { AI_MODELS, DEFAULT_LIMIT_USD, DEFAULT_MODEL, costUsd, modelById } from '@/lib/ai/models'
import { guestMode } from '@/lib/guest'
import { logBlocked, outboundOff } from '@/lib/notify.server'

export type AiTask =
  | 'seo-title'
  | 'seo-description'
  | 'faq'
  | 'intro'
  | 'article'
  | 'topics'
  | 'description'
  | 'review-reply'
  | 'chat'
  | 'search'
  | 'quiz'
  | 'test'
export const TASK_LABELS: Record<AiTask, string> = {
  'seo-title': 'SEO-заголовок',
  'seo-description': 'SEO-опис',
  faq: 'Питання й відповіді',
  intro: 'Короткий опис категорії',
  article: 'Чернетка статті',
  topics: 'Теми для блогу',
  description: 'Опис товару',
  'review-reply': 'Відповідь на відгук',
  chat: 'Відповідь у чаті',
  search: 'Розумний пошук',
  quiz: 'Підбір у квізі',
  test: 'Перевірка звʼязку',
}

export type AiSettingsState = {
  enabled: boolean
  model: string
  chatModel: string | null
  limitUsd: number
  hasKey: boolean
}

const hasKey = () => Boolean(process.env.ANTHROPIC_API_KEY)
/** Claude is closed with the other outside services, unless this copy opens it alone; never for the read-only guests. */
export const aiOff = () => guestMode() || (outboundOff() && process.env.AI_ALLOWED !== '1')

export async function aiSettings(payload: Payload): Promise<AiSettingsState> {
  const g = (await payload
    .findGlobal({ slug: 'ai-settings', overrideAccess: true, depth: 0 })
    .catch(() => null)) as {
    enabled?: boolean | null
    model?: string | null
    chatModel?: string | null
    monthlyLimitUsd?: number | null
  } | null
  const known = (id: unknown) => AI_MODELS.some((m) => m.id === id)
  const model = known(g?.model) ? (g!.model as string) : DEFAULT_MODEL
  const limit =
    typeof g?.monthlyLimitUsd === 'number' && g.monthlyLimitUsd >= 0
      ? g.monthlyLimitUsd
      : DEFAULT_LIMIT_USD
  return {
    enabled: Boolean(g?.enabled),
    model,
    chatModel: known(g?.chatModel) ? (g!.chatModel as string) : null,
    limitUsd: limit,
    hasKey: hasKey(),
  }
}

const monthStart = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), 1)

type Row = {
  task?: string | null
  model?: string | null
  costUsd?: number | null
  ok?: boolean | null
  inputTokens?: number | null
  outputTokens?: number | null
  createdAt: string
  error?: string | null
}

async function rowsSince(payload: Payload, since: Date): Promise<Row[]> {
  const r = await payload.find({
    collection: 'ai-usage',
    where: { createdAt: { greater_than_equal: since.toISOString() } },
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: {
      task: true,
      model: true,
      costUsd: true,
      ok: true,
      inputTokens: true,
      outputTokens: true,
      error: true,
      createdAt: true,
    },
    sort: '-createdAt',
  })
  return r.docs as Row[]
}

/** Dollars spent since the 1st of this month. */
export async function monthSpend(payload: Payload): Promise<number> {
  return (await rowsSince(payload, monthStart())).reduce((s, r) => s + (r.costUsd ?? 0), 0)
}

/** For the admin panel: this month, last month, today, by task, by model, the latest calls. */
export async function aiSpend(payload: Payload) {
  const now = new Date()
  const prevStart = new Date(now.getFullYear(), now.getMonth() - 1, 1)
  const rows = await rowsSince(payload, prevStart)
  const thisMonth = rows.filter((r) => new Date(r.createdAt) >= monthStart(now))
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const sum = (rs: Row[]) => rs.reduce((s, r) => s + (r.costUsd ?? 0), 0)
  const group = (key: 'task' | 'model') => {
    const m = new Map<string, { calls: number; usd: number }>()
    for (const r of thisMonth) {
      const k = r[key] ?? '—'
      const g = m.get(k) ?? { calls: 0, usd: 0 }
      g.calls++
      g.usd += r.costUsd ?? 0
      m.set(k, g)
    }
    return [...m.entries()].map(([k, v]) => ({ key: k, ...v })).sort((a, b) => b.usd - a.usd)
  }
  return {
    settings: await aiSettings(payload),
    month: {
      usd: sum(thisMonth),
      calls: thisMonth.length,
      failed: thisMonth.filter((r) => !r.ok).length,
    },
    prevMonth: (() => {
      const rs = rows.filter((r) => new Date(r.createdAt) < monthStart(now))
      return { usd: sum(rs), calls: rs.length }
    })(),
    today: (() => {
      const rs = thisMonth.filter((r) => new Date(r.createdAt) >= dayStart)
      return { usd: sum(rs), calls: rs.length }
    })(),
    byTask: group('task').map((g) => ({ ...g, label: TASK_LABELS[g.key as AiTask] ?? g.key })),
    byModel: group('model').map((g) => ({
      ...g,
      label: modelById(g.key).id === g.key ? modelById(g.key).label : g.key,
    })),
    latest: thisMonth.slice(0, 8).map((r) => ({
      at: r.createdAt,
      task: TASK_LABELS[r.task as AiTask] ?? r.task,
      model: r.model,
      tokens: (r.inputTokens ?? 0) + (r.outputTokens ?? 0),
      usd: r.costUsd ?? 0,
      ok: Boolean(r.ok),
      error: r.error ?? null,
    })),
  }
}

type Ask = {
  task: AiTask
  system: string
  prompt: string
  /** Default 2000: short texts; thinking counts too. */
  maxTokens?: number
  effort?: 'low' | 'medium' | 'high'
  userId?: number | null
  /** A JSON schema: the answer is JSON in that shape (structured outputs). */
  schema?: Record<string, unknown>
  /** Another model than the global one (e.g. the chat's own, «Модель для чату»); unknown ids are ignored. */
  model?: string | null
}
/** The answer of a model that declined the question. */
export const REFUSED = 'Модель відмовилась відповідати'

export type AiAnswer =
  { ok: true; text: string; model: string; usd: number } | { ok: false; reason: string }

let client: Anthropic | null = null
const anthropic = () => (client ??= new Anthropic())

async function log(payload: Payload, data: Record<string, unknown>) {
  await payload
    .create({ collection: 'ai-usage', data: data as never, overrideAccess: true })
    .catch((e) => {
      payload.logger.error({ err: e }, 'ai-usage log failed')
    })
}

/** Why the AI buttons can't work now, in a manager's words (null = they can): the admin greys them out with it
 * (GET /api/globals/ai-settings/status, components/admin/AiWriters). The same gates as askAI below. */
export async function aiBlocked(payload: Payload): Promise<string | null> {
  const s = await aiSettings(payload)
  if (!s.enabled)
    return 'ШІ вимкнено в цьому магазині — увімкнути може власник: Налаштування → Штучний інтелект.'
  if (!s.hasKey) return 'ШІ ще не підключено до магазину.'
  if (aiOff()) return 'ШІ вимкнено на цій копії сайту (тестовий режим).'
  if ((await monthSpend(payload)) >= s.limitUsd) return 'Ліміт ШІ на цей місяць вичерпано.'
  return null
}

export async function askAI(payload: Payload, a: Ask): Promise<AiAnswer> {
  const s = await aiSettings(payload)
  if (!s.enabled) return { ok: false, reason: 'ШІ вимкнено в «Налаштування → Штучний інтелект»' }
  if (!s.hasKey) return { ok: false, reason: 'Немає ключа ANTHROPIC_API_KEY на сервері' }
  if (aiOff()) {
    logBlocked(`Claude ${s.model}: ${a.task}`)
    return {
      ok: false,
      reason: 'ШІ вимкнено на цій копії сайту (тестовий режим)',
    }
  }
  const spent = await monthSpend(payload)
  if (spent >= s.limitUsd) {
    await log(payload, {
      task: a.task,
      model: s.model,
      ok: false,
      costUsd: 0,
      error: 'Ліміт на місяць вичерпано',
      userId: a.userId ?? null,
    })
    return { ok: false, reason: `Ліміт на місяць ($${s.limitUsd}) вичерпано` }
  }

  const chosen = a.model && AI_MODELS.some((m) => m.id === a.model) ? a.model : s.model
  const fallback = chosen !== 'claude-haiku-5-5'
  try {
    const res = await anthropic().beta.messages.create(
      {
        model: chosen,
        max_tokens: a.maxTokens ?? 2000,
        system: a.system,
        messages: [{ role: 'user', content: a.prompt }],
        output_config: {
          effort: a.effort ?? 'low',
          ...(a.schema ? { format: { type: 'json_schema' as const, schema: a.schema } } : {}),
        },
        ...(fallback
          ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }
          : {}),
      },
      { timeout: 120_000 },
    )
    const model = res.model || chosen
    const u = res.usage
    const usdCost = costUsd(model, {
      input: u.input_tokens ?? 0,
      output: u.output_tokens ?? 0,
      cacheRead: u.cache_read_input_tokens ?? 0,
      cacheWrite: u.cache_creation_input_tokens ?? 0,
    })
    const text = res.content
      .map((b) => (b.type === 'text' ? b.text : ''))
      .join('')
      .trim()
    const refused = res.stop_reason === 'refusal'
    const ok = !refused && text.length > 0
    await log(payload, {
      task: a.task,
      model,
      inputTokens:
        (u.input_tokens ?? 0) +
        (u.cache_read_input_tokens ?? 0) +
        (u.cache_creation_input_tokens ?? 0),
      outputTokens: u.output_tokens ?? 0,
      costUsd: usdCost,
      ok,
      error: refused ? REFUSED : ok ? null : 'Порожня відповідь',
      userId: a.userId ?? null,
    })
    return ok
      ? { ok: true, text, model, usd: usdCost }
      : { ok: false, reason: refused ? REFUSED : 'Порожня відповідь' }
  } catch (e) {
    const reason =
      e instanceof Anthropic.AuthenticationError
        ? 'Ключ ANTHROPIC_API_KEY не підійшов'
        : e instanceof Anthropic.PermissionDeniedError
          ? 'Ключ не має доступу до цієї моделі'
          : e instanceof Anthropic.RateLimitError
            ? 'Забагато запитів — спробуйте за хвилину'
            : e instanceof Anthropic.APIError
              ? `Помилка Claude API ${e.status ?? ''}: ${e.message}`.trim()
              : `Немає звʼязку з Claude: ${(e as Error).message}`
    await log(payload, {
      task: a.task,
      model: chosen,
      ok: false,
      costUsd: 0,
      error: reason.slice(0, 300),
      userId: a.userId ?? null,
    })
    return { ok: false, reason }
  }
}
