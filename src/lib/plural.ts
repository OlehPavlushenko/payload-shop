// Ukrainian plural forms for counts (1 товар, 2 товари, 5 товарів); plain TypeScript, no dependencies.

/**
 * Picks the Ukrainian plural form for `n`.
 * `forms` = [one, few, many], e.g. ['товар', 'товари', 'товарів'].
 */
export function pluralUk(n: number, forms: [string, string, string]): string {
  const abs = Math.abs(Math.trunc(n))
  const mod10 = abs % 10
  const mod100 = abs % 100

  if (mod10 === 1 && mod100 !== 11) return forms[0]
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return forms[1]
  return forms[2]
}
