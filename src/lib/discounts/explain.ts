// The engine explaining itself (lib/discounts/engine): why an entered code gives nothing (docs/DISCOUNTS.md §5.3),
// the cart's goals (gifts / discounts from a sum, for the progress bar), progress hints for automatic discounts not
// reached yet, and the short badge for product cards. Plain TypeScript.
import type { CartGoal, EngineDiscount, EngineLine } from './engineTypes'
import { eligibleTotals, items, money } from './engineMath'

/** Why a code gives nothing on this cart (§5.3). */
export function whyNot(d: EngineDiscount, lines: EngineLine[]) {
  const code = d.code ?? ''
  const t = eligibleTotals(d, lines)
  if (!t.qty)
    return `Код ${code} не діє на товари в кошику.${d.scopeLabel ? ` Діє на: ${d.scopeLabel}.` : ''}`
  const on = d.scope.all ? '' : d.scopeLabel ? ` на товари ${d.scopeLabel}` : ''
  if (t.sum < d.minSubtotal)
    return `Код ${code} діє від ${money(d.minSubtotal)}${on} — додайте ще ${money(d.minSubtotal - t.sum)}.`
  if (t.qty < d.minQuantity)
    return `Код ${code} діє від ${d.minQuantity} шт. — додайте ще ${d.minQuantity - t.qty}.`
  if (d.benefit.type === 'bxgy')
    return `Код ${code} діє, коли в кошику ${d.benefit.buyQty + d.benefit.getQty} ${items(d.benefit.buyQty + d.benefit.getQty)} з акції.`
  return `Код ${code} не дає знижки на цей кошик.`
}

/** Automatic discounts on the whole cart from a sum (a gift, a percent or a sum off the order), lowest first, at most
 * two: the milestones of the cart's progress bar beside free delivery. Reached = applied to this cart. */
export function goalsFor(all: EngineDiscount[], applied: EngineDiscount[]): CartGoal[] {
  const out: CartGoal[] = []
  for (const d of all) {
    if (!d.automatic || !d.scope.all || d.minSubtotal <= 0) continue
    const b = d.benefit
    const reached = applied.some((x) => x.id === d.id)
    if (b.type === 'gift' && (b.available || reached))
      out.push({ at: d.minSubtotal, kind: 'gift', title: b.title, reached })
    else if (b.type === 'percent' || b.type === 'fixedPerOrder')
      out.push({ at: d.minSubtotal, kind: 'discount', title: d.title, reached })
  }
  return out.sort((a, b) => a.at - b.at).slice(0, 2)
}

/** Progress hints of automatic discounts not reached yet, nearest first. */
export function hintsFor(waiting: EngineDiscount[], lines: EngineLine[]) {
  const out: { text: string; gap: number }[] = []
  for (const d of waiting) {
    const t = eligibleTotals(d, lines)
    const b = d.benefit
    if (b.type === 'gift' && b.available && t.qty > 0 && t.sum < d.minSubtotal) {
      out.push({
        text: `Ще ${money(d.minSubtotal - t.sum)} — і ${b.title} у подарунок`,
        gap: (d.minSubtotal - t.sum) / Math.max(1, d.minSubtotal),
      })
    } else if (b.type === 'gift' && b.available && !t.qty && d.scope.all && d.minSubtotal > 0) {
      out.push({ text: `Ще ${money(d.minSubtotal)} — і ${b.title} у подарунок`, gap: 1 })
    } else if (b.type === 'bxgy' && t.qty > 0) {
      const set = b.buyQty + b.getQty
      const need = set - (t.qty % set)
      if (t.qty < set || need < set)
        out.push({
          text: `${d.title}: додайте ще ${need} ${items(need)} з акції — і ${b.getPercent >= 100 ? 'найдешевший безкоштовно' : `найдешевший зі знижкою −${b.getPercent}%`}`,
          gap: need / set,
        })
    } else if (b.type === 'nthItem' && t.qty > 0 && t.qty % b.nth !== 0) {
      const need = b.nth - (t.qty % b.nth)
      out.push({
        text: `${d.title}: додайте ще ${need} ${items(need)} з акції — і найдешевший зі знижкою −${b.percent}%`,
        gap: need / b.nth,
      })
    } else if (
      (b.type === 'percent' || b.type === 'fixedPerOrder') &&
      t.qty > 0 &&
      t.sum < d.minSubtotal
    ) {
      out.push({
        text: `Ще ${money(d.minSubtotal - t.sum)} — і «${d.title}»`,
        gap: (d.minSubtotal - t.sum) / Math.max(1, d.minSubtotal),
      })
    }
  }
  return out.sort((a, b) => a.gap - b.gap).map((h) => h.text)
}

/** A short badge for a product card or page: «−10%», «2+1», «2-й −50%», «Подарунок». */
export function badgeOf(d: Pick<EngineDiscount, 'benefit'>): string | null {
  const b = d.benefit
  switch (b.type) {
    case 'percent':
      return `−${b.percent}%`
    case 'fixedPerItem':
      return `−${money(b.amount)}`
    case 'bxgy':
      return b.getPercent >= 100
        ? `${b.buyQty}+${b.getQty}`
        : `${b.buyQty + b.getQty}-й −${b.getPercent}%`
    case 'nthItem':
      return `${b.nth}-й −${b.percent}%`
    case 'fixedPrice':
      return 'Спецціна'
    case 'gift':
      return 'Подарунок'
    default:
      return null
  }
}
