// The recipient's name as Nova Poshta takes it: Cyrillic letters, apostrophe and hyphen only («FirstName has invalid
// characters» otherwise). A name typed in Latin («Oleg Pavlushenko») is spelled in Ukrainian letters («Олег
// Павлушенко») by the reverse of the official transliteration; digits, dots and other signs are dropped.
// Plain TypeScript; used by lib/checkout/novaposhta.server createWaybill. Tests: tests/int/npName.int.spec.ts.

// Longest first: «shch» before «sh» before «s»
const MULTI: [string, string][] = [
  ['shch', 'щ'],
  ['zh', 'ж'],
  ['kh', 'х'],
  ['ts', 'ц'],
  ['ch', 'ч'],
  ['sh', 'ш'],
  ['yu', 'ю'],
  ['iu', 'ю'],
  ['ya', 'я'],
  ['ia', 'я'],
  ['ye', 'є'],
  ['ie', 'є'],
  ['yi', 'ї'],
  ['yo', 'йо'],
]
const ONE: Record<string, string> = {
  a: 'а',
  b: 'б',
  c: 'к',
  d: 'д',
  e: 'е',
  f: 'ф',
  g: 'г',
  h: 'г',
  i: 'і',
  j: 'й',
  k: 'к',
  l: 'л',
  m: 'м',
  n: 'н',
  o: 'о',
  p: 'п',
  q: 'к',
  r: 'р',
  s: 'с',
  t: 'т',
  u: 'у',
  v: 'в',
  w: 'в',
  x: 'кс',
  y: 'и',
  z: 'з',
}

/** One word from Latin to Ukrainian letters, keeping a capital first letter. */
function cyrWord(word: string): string {
  const lower = word.toLowerCase()
  let out = ''
  for (let i = 0; i < lower.length;) {
    const multi = MULTI.find(([lat]) => lower.startsWith(lat, i))
    // A word-initial «y» before a vowel is «й» (Yurii → Юрій is handled by «yu»; Yan → Ян by «ya»)
    if (multi) {
      out += multi[1]
      i += multi[0].length
    } else {
      out += ONE[lower[i]!] ?? lower[i]
      i++
    }
  }
  // «-iy» / «-yi» endings of first names: Andriy → Андрій, Serhiy → Сергій
  out = out.replace(/іи$/, 'ій').replace(/ии$/, 'ий')
  return /^[A-Z]/.test(word) ? out.charAt(0).toUpperCase() + out.slice(1) : out
}

/** The name with Latin words spelled in Ukrainian letters and every sign NP refuses dropped. */
export function npName(raw: string): string {
  return raw
    .trim()
    .split(/\s+/)
    .map((w) => (/[a-z]/i.test(w) ? cyrWord(w) : w))
    .map((w) => w.replace(/[’ʼ`]/g, "'").replace(/[^\p{Script=Cyrillic}'-]/gu, ''))
    .filter(Boolean)
    .join(' ')
}
