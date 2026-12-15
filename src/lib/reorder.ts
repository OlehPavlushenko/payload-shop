// «Курс закінчується» — when to remind a buyer to buy again (shared, pure): each consumable line of an order lasts
// quantity × its pack days («Вистачає на 30 днів» / subscription.packDays, lib/subscriptions supplyDays); the first
// line to run out decides. The parcel needs ~2 days to arrive; the reminder goes `leadDays` before the end, never
// sooner than a week after the order. Also the signed one-click link's signature format. Plain TypeScript.

export type ReorderLine = { product: number; quantity: number; days: number | null }

const DAY = 86_400_000
export const TRANSIT_DAYS = 2
export const DEFAULT_LEAD_DAYS = 5

/** When to remind about this order, or null (nothing in it runs out by days). */
export function reorderDue(
  createdAt: string,
  lines: ReorderLine[],
  leadDays = DEFAULT_LEAD_DAYS,
): { at: Date; line: ReorderLine; runOut: Date } | null {
  const timed = lines.filter((l) => l.days && l.days > 0)
  if (!timed.length) return null
  const line = timed.reduce((a, b) =>
    (b.days ?? 0) * Math.max(1, b.quantity) < (a.days ?? 0) * Math.max(1, a.quantity) ? b : a,
  )
  const start = Date.parse(createdAt) + TRANSIT_DAYS * DAY
  const runOut = new Date(start + (line.days ?? 0) * Math.max(1, line.quantity) * DAY)
  const at = new Date(
    Math.max(runOut.getTime() - Math.max(0, leadDays) * DAY, Date.parse(createdAt) + 7 * DAY),
  )
  return { at, line, runOut }
}

/** «1 день» / «3 дні» / «5 днів». */
export function daysWord(n: number) {
  const a = Math.abs(n) % 100
  const b = a % 10
  const w = a > 10 && a < 20 ? 'днів' : b === 1 ? 'день' : b >= 2 && b <= 4 ? 'дні' : 'днів'
  return `${n} ${w}`
}

/** The one-click link's reference: «<order number>.<signature>» (lib/reorder.server signs). */
export const REORDER_REF = /^(\d{1,9})\.([0-9a-f]{16})$/
