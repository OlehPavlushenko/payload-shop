// The Claude models the shop may use («Штучний інтелект» global) with their prices, and the cost of one call.
// Prices are Anthropic's list prices in US dollars per million tokens (input / output; cache reads and writes are
// priced from them). Shared by the server (lib/ai.server: the cost of each call) and the admin panel
// (components/admin/AiSpend: the model cards). No imports.

export type AiModel = {
  id: string
  label: string
  /** One line for the owner: what it is good for. */
  note: string
  /** $ per 1M input / output tokens. */
  input: number
  output: number
  /** $ per 1M tokens read from the prompt cache. */
  cacheRead: number
}

export const AI_MODELS: AiModel[] = [
  {
    id: 'claude-haiku-5-5',
    label: 'Claude Haiku 5.5',
    note: 'Найдешевша й найшвидша — для демо, SEO-текстів і простих відповідей.',
    input: 0.1,
    output: 0.5,
    cacheRead: 0.01,
  },
  {
    id: 'claude-sonnet-5-5',
    label: 'Claude Sonnet 5.5',
    note: 'Золота середина: краще пише описи й відповідає в чаті, у 20 разів дорожча за Haiku.',
    input: 2,
    output: 10,
    cacheRead: 0.1,
  },
  {
    id: 'claude-opus-5-5',
    label: 'Claude Opus 5.5',
    note: 'Найрозумніша: складні тексти, аналіз, довгі відповіді. Найдорожча.',
    input: 4,
    output: 20,
    cacheRead: 0.2,
  },
]

/** The model used while the owner hasn't chosen one. */
export const DEFAULT_MODEL = 'claude-opus-5-5'
/** The monthly limit while the owner hasn't set one, $. */
export const DEFAULT_LIMIT_USD = 10

export const modelById = (id: string | null | undefined): AiModel =>
  AI_MODELS.find((m) => m.id === id) ?? AI_MODELS.find((m) => m.id === DEFAULT_MODEL)!

export type AiTokens = { input: number; output: number; cacheRead?: number; cacheWrite?: number }

/** The call's cost in dollars: cache writes cost 1.25 × input, cache reads their own price. */
export function costUsd(modelId: string, t: AiTokens): number {
  const m = modelById(modelId)
  const usd =
    (t.input * m.input +
      t.output * m.output +
      (t.cacheRead ?? 0) * m.cacheRead +
      (t.cacheWrite ?? 0) * m.input * 1.25) /
    1_000_000
  return Math.round(usd * 1e6) / 1e6
}

/** «$0.0012», «$1.35», «<$0.0001»: small sums keep their digits. */
export const usd = (n: number) =>
  n <= 0 ? '$0' : n < 0.0001 ? '<$0.0001' : n < 0.01 ? `$${n.toFixed(4)}` : `$${n.toFixed(2)}`
