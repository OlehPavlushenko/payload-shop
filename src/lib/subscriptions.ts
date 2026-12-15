// Subscriptions («Підписка», app «subscriptions», docs/subscriptions.md), the part shared by the browser and the
// server: the shop's rules (CheckoutSettings.subscriptions with the defaults in code), whether a product may be
// subscribed and at what percent (products.subscription), the intervals and how they read («кожні 30 днів»), the
// default interval from «Вистачає на», the consent text, statuses, and the buyer's choice in the browser (which cart
// lines are a subscription and how often: localStorage «bh-subscribe», like the bundle claims) sent with the cart
// pricing and the order. The server trusts nothing but cleanSubs() of it. Plain TypeScript, uses lib/plural.
import { pluralUk } from './plural'

export type SubRules = {
  /** The shop's discount for a subscription, %. */
  percent: number
  /** Every product unless it is switched off (else only products marked «Дозволити підписку»). */
  allProducts: boolean
  /** The intervals a buyer may pick, days. */
  intervals: number[]
  /** Days before the delivery the buyer is asked to confirm it. */
  remindDays: number
  /** Nobody answered by the date: a manager calls, or the delivery is skipped. */
  noAnswer: 'call' | 'skip'
  /** Cash on delivery allowed for renewals. */
  cod: boolean
  /** Packs per delivery: by how long one pack lasts, or always 1. */
  packs: 'supply' | 'one'
}

export const SUB_DEFAULTS: SubRules = {
  percent: 10,
  allProducts: false,
  intervals: [30, 45, 60],
  remindDays: 3,
  noAnswer: 'call',
  cod: true,
  packs: 'supply',
}

type RulesInput =
  | {
      percent?: number | null
      /** 'all' = every product not switched off; else (default) only products with «Дозволити». */
      allProducts?: string | null
      packs?: string | null
      intervals?: string | null
      remindDays?: number | null
      noAnswer?: string | null
      /** 'no' = card only. */
      cod?: string | null
    }
  | null
  | undefined

/** The intervals typed by the owner («30, 45, 60»), each 7–180 days, sorted, at most 6. */
export function parseIntervals(text: string | null | undefined): number[] {
  const out = [
    ...new Set(
      String(text ?? '')
        .split(/[^\d]+/)
        .map(Number)
        .filter((n) => Number.isInteger(n) && n >= 7 && n <= 180),
    ),
  ]
  return out.sort((a, b) => a - b).slice(0, 6)
}

/** The rules from the settings group, empty fields → the defaults. */
export function subRulesOf(s: RulesInput): SubRules {
  const intervals = parseIntervals(s?.intervals)
  const percent = Number(s?.percent)
  const remind = Number(s?.remindDays)
  return {
    percent:
      Number.isFinite(percent) && s?.percent != null
        ? Math.min(50, Math.max(0, percent))
        : SUB_DEFAULTS.percent,
    allProducts: s?.allProducts === 'all',
    intervals: intervals.length ? intervals : SUB_DEFAULTS.intervals,
    remindDays:
      Number.isInteger(remind) && remind >= 1 && remind <= 10 ? remind : SUB_DEFAULTS.remindDays,
    noAnswer: s?.noAnswer === 'skip' ? 'skip' : 'call',
    cod: s?.cod !== 'no',
    packs: s?.packs === 'one' ? 'one' : 'supply',
  }
}

type ProductSub = {
  subscription?: {
    mode?: string | null
    percent?: number | null
    packDays?: number | null
    plans?: string | null
  } | null
  landing?: { supply?: string | null } | null
}

/** The product's subscription discount, % (0 = subscription without a discount), or null when it can't be subscribed. */
export function productSubPercent(
  product: ProductSub | null | undefined,
  rules: SubRules | null | undefined,
): number | null {
  if (!rules || !product) return null
  const mode = product.subscription?.mode ?? 'default'
  if (mode === 'off') return null
  if (mode === 'default' && !rules.allProducts) return null
  const own = product.subscription?.percent
  return typeof own === 'number' && own >= 0 ? Math.min(50, own) : rules.percent
}

/** «щотижня», «кожні 2 тижні», «кожні 30 днів». */
export function intervalLabel(days: number): string {
  if (days === 7) return 'щотижня'
  if (days % 7 === 0 && days <= 28)
    return `кожні ${days / 7} ${pluralUk(days / 7, ['тиждень', 'тижні', 'тижнів'])}`
  return `${days % 10 === 1 && days % 100 !== 11 ? 'кожен' : 'кожні'} ${days} ${pluralUk(days, ['день', 'дні', 'днів'])}`
}

/** The short form for chips under «Привозити кожні»: «30 днів», «2 тижні», «тиждень». */
export function intervalShort(days: number): string {
  if (days === 7) return 'тиждень'
  if (days % 7 === 0 && days <= 28)
    return `${days / 7} ${pluralUk(days / 7, ['тиждень', 'тижні', 'тижнів'])}`
  return `${days} ${pluralUk(days, ['день', 'дні', 'днів'])}`
}

/** «Вистачає на 15 днів» / «1 місяць» / «2 тижні» → days, or null. */
export function supplyDays(supply: string | null | undefined): number | null {
  const m = String(supply ?? '').match(/(\d+)\s*(дн|дiб|діб|тиж|міс)/i)
  if (!m) return null
  const n = Number(m[1])
  const days = /^тиж/i.test(m[2]) ? n * 7 : /^міс/i.test(m[2]) ? n * 30 : n
  return days > 0 && days <= 365 ? days : null
}

/** A subscription plan: every `days` days, `packs` units. */
export type SubPlan = { days: number; packs: number }

/**
 * The plans offered on the product page (at most 3): the product's own list («30:2, 60:4»); else, when the shop counts
 * packs by supply and one pack lasts N days, 1 / 2 / 3 packs every N / 2N / 3N days (a pack for 15 days → every 30
 * days 2 packs), up to 180 days; else the shop's intervals with 1 pack.
 */
export function subPlans(product: ProductSub | null | undefined, rules: SubRules): SubPlan[] {
  const own = String(product?.subscription?.plans ?? '')
    .split(',')
    .map((x) => x.match(/^\s*(\d+)\s*[:×x]\s*(\d+)\s*$/))
    .filter((m): m is RegExpMatchArray => !!m)
    .map((m) => ({ days: Number(m[1]), packs: Number(m[2]) }))
    .filter((p) => p.days >= 7 && p.days <= 180 && p.packs >= 1 && p.packs <= 20)
  if (own.length) return own.slice(0, 3)
  const per = Number(product?.subscription?.packDays) || supplyDays(product?.landing?.supply)
  if (rules.packs === 'one' || !per || per < 7 || per > 180)
    return rules.intervals.slice(0, 3).map((days) => ({ days, packs: 1 }))
  return [1, 2, 3].map((packs) => ({ days: per * packs, packs })).filter((p) => p.days <= 180)
}

/** The plan picked first: the one nearest to a month. */
export function defaultPlan(plans: SubPlan[]): SubPlan | undefined {
  return plans.reduce<SubPlan | undefined>(
    (best, p) => (!best || Math.abs(p.days - 30) < Math.abs(best.days - 30) ? p : best),
    undefined,
  )
}

/** «Вистачає на 1 місяць» → 30: the interval nearest to how long the product lasts, else the first one. */
export function defaultInterval(supply: string | null | undefined, intervals: number[]): number {
  const m = String(supply ?? '').match(/(\d+)\s*(дн|дiб|діб|тиж|міс)/i)
  const first = intervals[0] ?? SUB_DEFAULTS.intervals[0]
  if (!m) return first
  const n = Number(m[1])
  const days = /^тиж/i.test(m[2]) ? n * 7 : /^міс/i.test(m[2]) ? n * 30 : n
  return intervals.reduce(
    (best, x) => (Math.abs(x - days) < Math.abs(best - days) ? x : best),
    first,
  )
}

export const SUB_STATUS = {
  pending: { label: 'Очікує оплати', tone: 'muted' },
  active: { label: 'Активна', tone: 'good' },
  paused: { label: 'На паузі', tone: 'muted' },
  cancelled: { label: 'Скасована', tone: 'bad' },
} as const
export type SubStatus = keyof typeof SUB_STATUS

export const CANCEL_REASONS = {
  expensive: 'Дорого',
  tooMuch: 'Залишається забагато',
  break: 'Роблю перерву',
  notHelp: 'Не підійшов товар',
  other: 'Інше',
} as const
export type CancelReason = keyof typeof CANCEL_REASONS

/** The text the buyer agrees to at the checkout (its version is kept with the consent). */
export const CONSENT_VERSION = 1
export const consentText = (lines: string) =>
  `Оформлюю підписку: ${lines}. Перед кожною доставкою магазин надішле нагадування, і замовлення буде створене лише після мого підтвердження. Пропустити, перенести чи скасувати підписку можна будь-коли за посиланням у нагадуванні або в кабінеті.`

// ── The buyer's choice in the browser ────────────────────────────────────────────────────────────────
export type SubPick = { product: number; variant: number | null; days: number }

export const SUB_KEY = 'bh-subscribe'
export const SUB_EVENT = 'subscribe:change'

/** Picks from the browser or a request body: integer ids, 7–180 days, one per product + variant, at most 20. */
export function cleanSubs(v: unknown): SubPick[] {
  const out: SubPick[] = []
  for (const x of Array.isArray(v) ? v : []) {
    const r = (x ?? {}) as { product?: unknown; variant?: unknown; days?: unknown }
    const product = Number(r.product)
    const variant = r.variant == null ? null : Number(r.variant)
    const days = Math.round(Number(r.days))
    if (
      !Number.isInteger(product) ||
      product <= 0 ||
      (variant !== null && (!Number.isInteger(variant) || variant <= 0))
    )
      continue
    if (!Number.isInteger(days) || days < 7 || days > 180) continue
    if (out.some((o) => o.product === product && o.variant === variant)) continue
    out.push({ product, variant, days })
    if (out.length >= 20) break
  }
  return out
}

export const subKey = (product: number, variant: number | null | undefined) =>
  `${product}:${variant ?? ''}`

export function readSubs(): SubPick[] {
  try {
    return cleanSubs(JSON.parse(localStorage.getItem(SUB_KEY) || '[]'))
  } catch {
    return []
  }
}

function writeSubs(list: SubPick[]) {
  try {
    localStorage.setItem(SUB_KEY, JSON.stringify(list))
  } catch {}
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(SUB_EVENT))
}

/** Make a cart line a subscription every `days` (null = a one-time purchase again). */
export function setSub(product: number, variant: number | null, days: number | null) {
  const rest = readSubs().filter((s) => !(s.product === product && s.variant === variant))
  writeSubs(days ? [...rest, { product, variant, days }] : rest)
}

/** After the order: the choices are used up. */
export const clearSubs = () => writeSubs([])

/** The picks that match the cart's lines (a removed line's pick is ignored). */
export const subsFor = (subs: SubPick[], lines: { product: number; variant: number | null }[]) =>
  subs.filter((s) =>
    lines.some((l) => l.product === s.product && (l.variant ?? null) === s.variant),
  )
