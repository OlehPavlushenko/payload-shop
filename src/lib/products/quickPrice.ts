// Price rules of the products list's quick edits (components/admin/ProductsList, lib/products/quickEdit.server):
// a price typed in hryvnias («912», «912,50», «1 250») read into kopecks, and «Змінити ціну на ±%» rounded to whole
// hryvnias (never below 1 ₴); an old (crossed-out) price must be above the price. Plain TypeScript, safe in the browser; tests in tests/int/quickPrice.int.spec.ts.

/** Highest price the list accepts: 1 000 000 ₴ in kopecks (a typo guard, not a business rule). */
export const MAX_PRICE = 100_000_000

/** «912» / «912,50» / «1 250.5» in hryvnias → kopecks; null for anything else (empty, letters, 0 or less, too big). */
export function parseHryvnias(text: string): number | null {
  const s = String(text ?? '')
    .replace(/[\s  ₴]/g, '')
    .replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null
  const kop = Math.round(Number(s) * 100)
  return kop > 0 && kop <= MAX_PRICE ? kop : null
}

/** A stock typed in the list: a whole number 0…99 999, else null. */
export function parseStock(text: string): number | null {
  const s = String(text ?? '').replace(/[\s ]/g, '')
  if (!/^\d{1,5}$/.test(s)) return null
  return Number(s)
}

/** A percent for «Змінити ціну»: a whole number from −90 to +300, not 0; else null. */
export function parsePercent(v: unknown): number | null {
  const n =
    typeof v === 'number'
      ? v
      : Number(
          String(v ?? '')
            .replace(/[\s%+]/g, '')
            .replace(/[−–]/g, '-')
            .replace(',', '.'),
        )
  if (!Number.isInteger(n) || n === 0 || n < -90 || n > 300) return null
  return n
}

/** The price after «±percent», in kopecks rounded to whole hryvnias, at least 1 ₴ (unchanged for no price). */
export function changeByPercent(kop: number, percent: number): number {
  if (!(kop > 0)) return kop
  const next = Math.round((kop * (100 + percent)) / 100 / 100) * 100
  return Math.min(MAX_PRICE, Math.max(100, next))
}

export const OLD_PRICE_MESSAGE = 'Стара ціна має бути більшою за ціну'

/** Why this old price can't be saved next to this price (kopecks; null = no old price), or null when it can. */
export function oldPriceError(compareAt: number | null, price: number): string | null {
  return compareAt !== null && compareAt <= price ? OLD_PRICE_MESSAGE : null
}
