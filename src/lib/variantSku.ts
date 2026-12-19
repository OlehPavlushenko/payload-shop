// Variant SKUs (артикули) for the product's «Варіанти» table: «Заповнити артикули» builds a code from the product's
// base (its own SKU, else the first words of its address) and a short code of each value — digits kept with a short
// unit («1 місяць» → 1M, «250 мл» → 250ML), words transliterated and cut to 4 letters («Подарункова коробка» → PODA),
// a clash inside one option gets a digit (STAN, STAN2). duplicateSkus finds codes used twice (case and spaces
// ignored): the table marks them, the server refuses them (collections/Products/variantsEndpoint) — the feeds send
// the SKU to Google (mpn), Rozetka (vendorCode) and Prom (code). Plain TypeScript, server and browser; uses lib/slug.
import { slugify } from '@/lib/slug'

const word = (s: string) => slugify(s).replace(/-/g, '').toUpperCase()

/** A short code of one option value: «1 місяць» → 1M, «250 мл» → 250ML, «Міні» → MINI, «Подарункова коробка» → PODA. */
export function valueCode(value: string): string {
  const m = value.trim().match(/^(\d+(?:[.,]\d+)?)\s*(\S*)/)
  if (m) {
    const unit = word(m[2] ?? '')
    return m[1].replace(/[.,]/, '') + (unit.length <= 3 ? unit : unit.slice(0, 1))
  }
  const first = word(value.trim().split(/\s+/)[0] ?? '')
  return first.slice(0, 4) || 'X'
}

/** The product part: its own SKU, else the first two words of its address, 4 letters each («start-box-beauty» →
 *  STAR-BOX, «sheiker-biotech-wave» → SHEI-BIOT), so the whole code stays short enough to read in the table. */
export function skuBase(
  productSku: string | null | undefined,
  slug: string | null | undefined,
): string {
  const own = String(productSku ?? '').trim()
  if (own) return own.toUpperCase()
  return (
    String(slug ?? '')
      .split('-')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w.slice(0, 4))
      .join('-')
      .toUpperCase() || 'SKU'
  )
}

/** Codes of every option's values, unique inside the option («Стандарт», «Стандартна» → STAN, STAN2). */
export function optionCodes(options: { values: string[] }[]): Map<string, string>[] {
  return options.map((o) => {
    const seen = new Set<string>()
    const codes = new Map<string, string>()
    for (const v of o.values) {
      let code = valueCode(v)
      for (let n = 2; seen.has(code); n++) code = `${valueCode(v)}${n}`
      seen.add(code)
      codes.set(v, code)
    }
    return codes
  })
}

/** The suggested SKU of one combination: base + value codes, joined with «-», at most 64 characters. */
export function suggestSku(base: string, codes: Map<string, string>[], values: string[]): string {
  return [base, ...values.map((v, i) => codes[i]?.get(v) ?? valueCode(v))].join('-').slice(0, 64)
}

const norm = (s: string) => s.trim().toUpperCase()

/** SKUs used more than once (normalised: case and outer spaces ignored); empty ones don't count. */
export function duplicateSkus(skus: string[]): Set<string> {
  const seen = new Set<string>()
  const twice = new Set<string>()
  for (const s of skus.map(norm).filter(Boolean)) (seen.has(s) ? twice : seen).add(s)
  return twice
}

export const isDuplicateSku = (dups: Set<string>, sku: string) => dups.has(norm(sku))
