// How many pieces count as «закінчується»: the product page's «Залишилось N шт.», the admin home's «Закінчуються» list
// and the managers' Telegram alert (lib/stock.server) use this one number. Also the rule for a stock number typed in
// the admin (mergeStock). Plain TypeScript, safe in the browser.
export const LOW_STOCK = 5

/**
 * A stock number typed in the admin, applied as a CHANGE to what the form loaded (like Shopify's adjustments): the
 * manager opened a product with 10, typed 15, and meanwhile an order took 2 — the result is 13, not 15 (and an
 * untouched field keeps the 8, instead of putting the sold pieces back). `base` = what the form showed; without it
 * the typed number is taken as is.
 */
export function mergeStock(
  current: number,
  typed: number,
  base: number | null | undefined,
): number {
  if (typeof base !== 'number' || !Number.isFinite(base)) return Math.max(0, Math.round(typed))
  return Math.max(0, Math.round(current + (typed - base)))
}
