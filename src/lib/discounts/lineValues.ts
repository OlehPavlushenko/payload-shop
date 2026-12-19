// What an order's lines are worth after its discounts — read from the split the discounts engine stored on each
// line (orders.lines[i].total, .discounts; lib/discounts/engine), so refunds, fiscal receipts and WayForPay use the
// same kopecks. Orders placed before the engine have no stored split: their order discounts are spread by each
// line's share of the goods, as before. Plain TypeScript.
import type { Order } from '@/payload-types'

import { allocate } from './engine'

type StoredLine = { price: number; quantity: number; total?: number | null; gift?: boolean | null }

const linesOf = (order: Pick<Order, 'lines'>) =>
  ((order.lines ?? []) as StoredLine[]).filter(Boolean)
const hasSplit = (lines: StoredLine[]) =>
  lines.length > 0 && lines.every((l) => typeof l.total === 'number')

/** Each line's value after the order's discounts (kopecks; bonuses and gift cards are payments, not counted). */
export function lineValues(order: Pick<Order, 'lines' | 'totals'>): number[] {
  const lines = linesOf(order)
  if (hasSplit(lines)) return lines.map((l) => l.total as number)
  // Before the engine: the sets, «Більше — вигідніше» and the code spread by each line's share of the goods
  const t = order.totals ?? {}
  const gross = lines.reduce((s, l) => s + l.price * l.quantity, 0)
  const off = Math.min(gross, (t.bundleDiscount ?? 0) + (t.volumeDiscount ?? 0) + (t.discount ?? 0))
  const shares = allocate(
    off,
    lines.map((l) => l.price * l.quantity),
  )
  return lines.map((l, i) => l.price * l.quantity - shares[i])
}

/** The discount per line for the fiscal receipt: the stored discounts plus the line's share of the bonuses (a
 * bonus is a discount for the register), so price × quantity − discount adds up to what was paid. */
export function receiptOffs(order: Pick<Order, 'lines' | 'totals' | 'amount'>): number[] {
  const lines = linesOf(order)
  const gross = lines.map((l) => l.price * l.quantity)
  if (hasSplit(lines)) {
    const values = lines.map((l) => l.total as number)
    const bonus = allocate(
      Math.min(
        order.totals?.bonusSpent ?? 0,
        values.reduce((s, v) => s + v, 0),
      ),
      values,
    )
    return gross.map((g, i) => g - values[i] + bonus[i])
  }
  // Before the engine: everything not paid spread by each line's share
  const paid = (order.amount ?? 0) + (order.totals?.giftCard ?? 0)
  const total = gross.reduce((s, g) => s + g, 0)
  return allocate(Math.max(0, total - paid), gross)
}

export type DiscountRow = { label: string; amount: number; code?: string }

/** The discount rows of an order's summary (admin panel, order page, e-mails): every discount the engine applied
 * (totals.applied) with its sum; older orders: the set, «Більше — вигідніше» and the code. Free shipping has no sum
 * here (the delivery row says it). */
export function discountRows(totals: Order['totals'] | null | undefined): DiscountRow[] {
  const t = totals ?? {}
  const applied = Array.isArray(t.applied)
    ? (t.applied as { title?: string; code?: string; amount?: number; builtin?: string }[])
    : null
  if (applied) {
    return applied
      .filter((a) => (a.amount ?? 0) > 0)
      .map((a) => ({
        label:
          a.builtin === 'bundle'
            ? t.bundleNote || a.title || 'Знижка за набір'
            : a.code
              ? `Промокод ${a.code}`
              : a.title || 'Знижка',
        amount: a.amount ?? 0,
        ...(a.code ? { code: a.code } : {}),
      }))
  }
  return [
    ...((t.bundleDiscount ?? 0) > 0
      ? [{ label: t.bundleNote || 'Знижка за набір', amount: t.bundleDiscount ?? 0 }]
      : []),
    ...((t.volumeDiscount ?? 0) > 0
      ? [{ label: 'Більше — вигідніше', amount: t.volumeDiscount ?? 0 }]
      : []),
    ...((t.discount ?? 0) > 0
      ? [
          {
            label: `Промокод ${t.discountCode ?? ''}`.trim(),
            amount: t.discount ?? 0,
            ...(t.discountCode ? { code: t.discountCode } : {}),
          },
        ]
      : []),
  ]
}
