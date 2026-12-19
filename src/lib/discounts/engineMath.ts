// The engine's small maths (lib/discounts/engine): a discount's class and what combines with what, the gift line's
// price, money in messages («1 000 ₴», «57,80 ₴»), spreading a sum over lines by the largest remainder (allocate),
// whole-hryvnia percents, a line in a discount's scope and the eligible goods. Plain TypeScript.
import { pluralUk } from '@/lib/plural'
import type { DClass, EngineDiscount, EngineLine, Scope } from './engineTypes'

/** The class a discount belongs to. */
export function classOf(d: Pick<EngineDiscount, 'benefit' | 'appliesToOrder'>): DClass {
  if (d.benefit.type === 'freeShipping') return 'shipping'
  if ((d.benefit.type === 'percent' || d.benefit.type === 'fixedPerOrder') && d.appliesToOrder)
    return 'order'
  return 'product'
}

/** Two discounts may stand together only when each allows the other's class. */
export const combinable = (a: EngineDiscount, b: EngineDiscount) =>
  a.combines[classOf(b)] && b.combines[classOf(a)]

/** A gift line costs the buyer 1 ₴ (registers refuse 0 ₴ lines). */
export const GIFT_PRICE = 100
/** What free delivery is worth when comparing sets (the carrier's price isn't known before the order). */
export const SHIPPING_VALUE = 7000

// ── Money in messages: «1 000 ₴», «57,80 ₴» ──
export const whole = new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 })
export const cents = new Intl.NumberFormat('uk-UA', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
export const money = (kop: number) =>
  `${kop % 100 === 0 ? whole.format(kop / 100) : cents.format(kop / 100)} ₴`
export const items = (n: number) => pluralUk(n, ['товар', 'товари', 'товарів'])

/** Spread `total` over `weights` by the largest remainder: the parts are whole kopecks and add up to `total`. */
export function allocate(total: number, weights: number[]): number[] {
  const sum = weights.reduce((s, w) => s + Math.max(0, w), 0)
  if (total <= 0 || sum <= 0) return weights.map(() => 0)
  const raw = weights.map((w) => (Math.max(0, w) * total) / sum)
  const parts = raw.map(Math.floor)
  let rest = total - parts.reduce((s, p) => s + p, 0)
  const order = raw
    .map((r, i) => ({ i, frac: r - Math.floor(r), w: weights[i] }))
    .filter((x) => x.w > 0)
    .sort((a, b) => b.frac - a.frac || b.w - a.w || a.i - b.i)
  for (let k = 0; rest > 0 && order.length; k = (k + 1) % order.length, rest--) parts[order[k].i]++
  return parts
}

/** Is the line in the discount's scope? */
export function inScope(s: Scope, l: EngineLine) {
  if (s.excludeProducts.includes(l.product)) return false
  if (s.excludeCategories.some((c) => l.categories.includes(c))) return false
  if (s.skipSale && l.onSale) return false
  if (s.all) return true
  return s.products.includes(l.product) || s.categories.some((c) => l.categories.includes(c))
}

/** A percent of a sum in kopecks, rounded to whole hryvnias (buyers see «−22 ₴», not «−21,95 ₴»), never above the sum. */
export function wholePercent(sum: number, percent: number): number {
  if (percent >= 100) return Math.max(0, sum)
  return Math.min(sum, Math.round((sum * Math.max(0, percent)) / 10000) * 100)
}

/** The eligible lines' subtotal and quantity before any discount (product-class conditions). */
export function eligibleTotals(d: EngineDiscount, lines: EngineLine[]) {
  let sum = 0
  let qty = 0
  for (const l of lines)
    if (inScope(d.scope, l)) {
      sum += l.price * l.quantity
      qty += l.quantity
    }
  return { sum, qty }
}
