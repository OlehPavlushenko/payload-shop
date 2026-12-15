// Search with typos: when a query finds nothing, guess what the buyer meant from the shop's own words — product,
// category and brand titles — and search for that instead («кром» → «крем», «кологен» → «колаген», «rhtv» typed
// with the English keyboard → «крем», «сщддфпут» → «collagen»). Each word of the query is checked on its own:
// a word that starts some shop word stays; else the keyboard-layout swap if it starts a shop word; else the
// closest shop word within 1 letter (2 for words of 7+ letters: a missing, extra, wrong or swapped letter),
// comparing against the start of longer words too («колог» → «колаген»). Frequent words win ties.
// The vocabulary is read once and cached for 10 minutes (plain SQL on SQLite: one query over the titles; the
// Local API elsewhere). Used by /next/search and the /search page. Server only; uses next/cache and the Local API.
import { unstable_cache } from 'next/cache'
import type { Payload } from 'payload'

type Drizzle = { all: (q: unknown) => Promise<Record<string, unknown>[]> }

/** Lowercase, «ё» → «е», every apostrophe as ’. */
export const normalizeWord = (w: string) =>
  w
    .toLocaleLowerCase('uk')
    .replace(/ё/g, 'е')
    .replace(/['ʼ`‘]/g, '’')
/** Words of a text: letters, digits and apostrophes inside a word. */
export const wordsOf = (text: string) =>
  (normalizeWord(text).match(/[\p{L}\d]+(?:’[\p{L}]+)*/gu) ?? []).filter((w) => w.length > 1)

// The Ukrainian keyboard over the English one (and back), for a word typed in the wrong layout
const EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.`"
const UK = 'йцукенгшщзхїфівапролджєячсмитьбю’'
const toUk = new Map([...EN].map((c, i) => [c, UK[i]]))
const toEn = new Map([...UK].map((c, i) => [c, EN[i]]))
export function swapLayout(word: string): string | null {
  const latin = /^[a-z;'[\],.`]+$/.test(word)
  const map = latin ? toUk : /^[\p{Script=Cyrillic}’]+$/u.test(word) ? toEn : null
  if (!map) return null
  return [...word].map((c) => map.get(c) ?? c).join('')
}

/** Damerau–Levenshtein (optimal string alignment) distance, giving up above `max`. */
export function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  const m = a.length
  const n = b.length
  let prev2: number[] = []
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    let best = i
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        v = Math.min(v, prev2[j - 2] + 1)
      cur.push(v)
      if (v < best) best = v
    }
    if (best > max) return max + 1
    prev2 = prev
    prev = cur
  }
  return prev[n]
}

export type Vocabulary = { words: string[]; freq: Record<string, number> }

/** The shop's words from published product titles and category / brand titles, with how often each occurs. */
export function buildVocabulary(titles: string[]): Vocabulary {
  const freq: Record<string, number> = {}
  for (const t of titles) for (const w of new Set(wordsOf(t))) freq[w] = (freq[w] ?? 0) + 1
  return { words: Object.keys(freq), freq }
}

const loadVocabulary = unstable_cache(
  async (): Promise<Vocabulary> => {
    const { getPayload } = await import('payload')
    const { default: config } = await import('@payload-config')
    const payload = await getPayload({ config })
    return buildVocabulary(await shopTitles(payload))
  },
  ['search-vocabulary'],
  { revalidate: 600, tags: ['search-vocabulary'] },
)

async function shopTitles(payload: Payload): Promise<string[]> {
  if ((payload.db as { name?: string }).name === 'sqlite') {
    try {
      const { sql } = await import('@payloadcms/db-sqlite')
      const db = (payload.db as unknown as { drizzle: Drizzle }).drizzle
      const rows = await db.all(
        sql`select title from products where _status = 'published' and deleted_at is null union all select title from categories`,
      )
      return rows.map((r) => String(r.title ?? ''))
    } catch (e) {
      payload.logger.warn({ err: e }, '[search] SQL titles failed, using the Local API')
    }
  }
  const [products, categories] = await Promise.all([
    payload.find({
      collection: 'products',
      where: { _status: { equals: 'published' } },
      pagination: false,
      depth: 0,
      select: { title: true },
    }),
    payload.find({
      collection: 'categories',
      pagination: false,
      depth: 0,
      select: { title: true },
    }),
  ])
  return [...products.docs, ...categories.docs].map((d) => d.title ?? '')
}

/** The closest shop word for one query word, or the word itself when it already starts a shop word. */
export function correctWord(word: string, vocab: Vocabulary): string {
  if (word.length < 3 || /^\d+$/.test(word)) return word
  const starts = (w: string) => vocab.words.some((v) => v.startsWith(w))
  if (starts(word)) return word
  const swapped = swapLayout(word)
  if (swapped && swapped.length >= 2 && starts(swapped)) return swapped
  if (word.length < 4) return word
  const max = word.length >= 7 ? 2 : 1
  // Best: fewest changes, then a whole word over the start of a longer one («колаген» before «колагеном»); among whole
  // words the more frequent, among word starts the shorter word (it matches inside the longer forms too)
  let best: { w: string; d: number; part: number; f: number } | null = null
  for (const v of vocab.words) {
    if (v.length < word.length - max) continue
    // The whole word, or the start of a longer one (a buyer types the beginning)
    const whole = distance(word, v, max)
    const start = v.length > word.length ? distance(word, v.slice(0, word.length), max) : max + 1
    const d = Math.min(whole, start)
    if (d > max) continue
    const part = whole === d ? 0 : 1
    const f = vocab.freq[v] ?? 0
    const tie = (a: number, b: number) => (a === b ? 0 : a < b ? -1 : 1)
    const rank = best
      ? tie(d, best.d) ||
        tie(part, best.part) ||
        (part
          ? tie(v.length, best.w.length) || tie(best.f, f)
          : tie(best.f, f) || tie(v.length, best.w.length))
      : -1
    const better = rank < 0
    if (better) best = { w: v, d, part, f }
  }
  return best?.w ?? word
}

/** What the buyer probably meant, or null when nothing would change. */
export function correctWith(q: string, vocab: Vocabulary): string | null {
  const words = wordsOf(q)
  if (!words.length) return null
  const fixed = words.map((w) => correctWord(w, vocab))
  return fixed.some((w, i) => w !== words[i]) ? fixed.join(' ') : null
}

export async function correctQuery(q: string): Promise<string | null> {
  return correctWith(q, await loadVocabulary())
}
