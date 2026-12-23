// Barcodes (штрихкод: EAN-13, also EAN-8, UPC-12, GTIN-14) as Google Merchant, the feeds and the product page's JSON-LD
// want them: digits only, with a right check digit — a wrong one gets the product refused. Used by the product's field,
// the «Варіанти» table and its endpoint. Plain TypeScript, server and browser. Test: tests/int/feeds.int.spec.ts.

/** «4 820…» / «4820-…» → digits. */
export const cleanGtin = (v: unknown) => String(v ?? '').replace(/[\s-]/g, '')

/** A real barcode: 8, 12, 13 or 14 digits whose last one checks the rest (3-1-3-1… from the right). */
export function isGtin(v: unknown): boolean {
  const s = cleanGtin(v)
  if (!/^(\d{8}|\d{12,14})$/.test(s) || /^0+$/.test(s)) return false
  const sum = [...s.slice(0, -1)].reverse().reduce((a, d, i) => a + Number(d) * (i % 2 ? 1 : 3), 0)
  return (10 - (sum % 10)) % 10 === Number(s.at(-1))
}

/** Typed, but not a barcode (an empty one is fine). */
export const wrongGtin = (v: unknown) => !!cleanGtin(v) && !isGtin(v)

export const GTIN_WRONG =
  'Це не штрихкод: перевірте цифри під смужками на упаковці (зазвичай їх 13).'
