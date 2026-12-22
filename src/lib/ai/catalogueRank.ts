// Which products of a big shop the AI gets to see (lib/ai/catalogue.server): Claude can't read 10 000 lines per
// question, so the products are ranked by what the buyer asked — words in any case form in the title, sections and subtitle (rare
// words weigh more), the quiz answers' filter values, a price limit from the text («до 1000 грн») — and the rest of the
// list is filled with the best rated of every section, so a question in other words («щось від втоми») still has
// something to choose from. Pure functions, no imports; tests/int/aiCatalogue.int.spec.ts.

/** A product as the ranking sees it (prices in kopecks; `purposes`, `features`, `form` are the filter values). */
export type RankItem = {
  id: number
  title: string
  /** What the product is for: the page's short line and «Призначення», the names of its filter values. */
  subtitle: string
  sections: string[]
  form: string | null
  purposes: string[]
  features: string[]
  price: number | null
  available: boolean
  rating: number
}
/** What the list is for: the buyer's words, or the quiz answers (values, a price limit in hryvnias). */
export type CatalogueNeed = {
  text?: string
  purposes?: string[]
  forms?: string[]
  features?: string[]
  maxPrice?: number | null
  /** Only products that can be bought within the price limit (the quiz drops the others anyway). */
  buyableOnly?: boolean
}

const APOSTROPHE = /['’ʼ`‘]/g
const words = (s: string) =>
  s
    .toLowerCase()
    .replace(APOSTROPHE, "'")
    .match(/[\p{L}\d]+(?:'\p{L}+)*/gu) ?? []

// Short words whose stem itself changes
const SPECIAL: Record<string, string> = { сну: 'сон', сном: 'сон', сні: 'сон', снів: 'сон' }
const ENDING = /(?:ами|ями|ого|ому|ими|ою|ею|єю|ах|ях|ів|їв|ам|ям|ої|ій|их|им|[аеиіїоуюяєйь])$/u

/** A word without its case ending, at most 5 letters: «омегу» = «Омега», «суглобів» = «суглоби», «пам'яті» = «Памʼять». */
function root(word: string): string {
  const w = word.replace(/'/g, '')
  const cut = w.replace(ENDING, '')
  return SPECIAL[w] ?? (cut.length >= 3 ? cut : w).slice(0, 5)
}
const roots = (s: string) =>
  new Set(
    words(s)
      .filter((w) => w.length > 2)
      .map(root),
  )

/** Words of a question that say nothing about the product («для» would match every «Для дому»). */
const IDLE = new Set(
  (
    'для від при без або про під після перед між через щоб щось хтось якщо коли тому також дуже ще вже ' +
    'мені мене моя моє мій мого моєї вам вас ваш нам нас цей ця цього такий яка який яке які якого що чого ' +
    'треба потрібно потрібен потрібна потрібні хочу хотіла хотів шукаю можна можете можу порадьте порадити підкажіть ' +
    'підберіть допоможіть скажіть будь ласка добрий доброго день дня вечір привіт вітаю дякую скільки коштує ціна ' +
    'грн гривень гривні дорожче дешевше більше менше краще кращий краща товар товари купити замовити наявності маєте'
  ).split(' '),
)

// A bare number counts as a price only at the end of a phrase («до 1000 мг», «до 120 капсул» are not prices)
const PRICE =
  /(?:^|[^\p{L}])(?:до|дешевше|не дорожче|не більше|в межах)\s+(?:за\s+|ніж\s+)?(\d{1,3}(?:[\s\u00a0]\d{3})+|\d+)(?:\s*(грн|гривень|гривні|₴|uah)(?!\p{L})|(?=\s*(?:$|[.,!?;)]|(?:для|від|щоб|або|та|і|й|з)\s)))/u

/** The price limit in the buyer's words, in hryvnias: «до 1000 грн», «не дорожче 1 500» (not «до 30 днів»). */
export function priceLimit(text: string): number | null {
  const m = text.toLowerCase().match(PRICE)
  if (!m) return null
  const n = Number(m[1].replace(/\D/g, ''))
  return n > 0 && (m[2] || n >= 100) ? n : null
}

/** What the buyer asks about, without the idle words and the price: root → its LIKE pattern for the descriptions
 *  («_» stands for an apostrophe of any kind). */
export function askedRoots(text: string): Map<string, string> {
  const asked = new Map<string, string>()
  for (const w of words(text.toLowerCase().replace(PRICE, ' '))) {
    if (w.length < 3 || IDLE.has(w)) continue
    const r = root(w)
    const at = w.indexOf("'")
    asked.set(r, at > 0 && at < r.length ? `${r.slice(0, at)}_${r.slice(at)}` : r)
  }
  return asked
}

/** The ids to show the AI, the closest first: matches up to three quarters of `limit`, then the best of each section. */
export function rankCatalogue(
  items: RankItem[],
  need: CatalogueNeed,
  limit: number,
  /** Asked root → the products whose description has it (the weakest sign, but often the only one). */
  mentions: Map<string, Set<number>> = new Map(),
): number[] {
  const max = (need.maxPrice ?? priceLimit(need.text ?? '') ?? Infinity) * 100
  const fits = (p: RankItem) => (p.price ?? 0) <= max
  const pool = need.buyableOnly ? items.filter((p) => p.available && fits(p)) : items

  const asked = [...askedRoots(need.text ?? '').keys()]
  const texts = pool.map((p) => ({
    title: roots(p.title),
    sections: roots(p.sections.join(' ')),
    subtitle: roots(p.subtitle),
  }))
  // A word half of the shop has says little, a rare one says a lot
  const weight = new Map(
    asked.map((s) => {
      const n = pool.filter(
        (p, i) =>
          texts[i].title.has(s) ||
          texts[i].sections.has(s) ||
          texts[i].subtitle.has(s) ||
          mentions.get(s)?.has(p.id),
      ).length
      return [s, n ? Math.log(1 + pool.length / n) : 0]
    }),
  )
  const shared = (a: string[], b?: string[]) => a.filter((x) => b?.includes(x)).length
  const scored = pool.map((p, i) => {
    let score =
      4 * shared(p.purposes, need.purposes) +
      2 * shared(p.features, need.features) +
      (p.form && need.forms?.includes(p.form) ? 2 : 0)
    for (const [s, w] of weight)
      if (w)
        score +=
          w *
          ((texts[i].title.has(s) ? 3 : 0) +
            (texts[i].sections.has(s) ? 2 : 0) +
            (texts[i].subtitle.has(s) ? 1.5 : 0) +
            (mentions.get(s)?.has(p.id) ? 0.5 : 0))
    // Too expensive or sold out: kept, after the ones that fit
    if (!fits(p)) score *= 0.2
    if (!p.available) score *= 0.5
    return { p, score }
  })
  const best = (a: RankItem, b: RankItem) =>
    Number(b.available) - Number(a.available) || b.rating - a.rating || a.id - b.id
  const picked = scored
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || best(a.p, b.p))
    .slice(0, Math.ceil(limit * 0.75))
    .map((x) => x.p.id)

  // The rest of the room: one by one from every section, its best rated first
  const seen = new Set(picked)
  const bySection = new Map<string, RankItem[]>()
  for (const p of pool)
    if (!seen.has(p.id) && fits(p)) {
      const key = p.sections[0] ?? ''
      const list = bySection.get(key)
      if (list) list.push(p)
      else bySection.set(key, [p])
    }
  // Bigger sections first, so a shop with more sections than room shows its main ones
  const queues = [...bySection.values()].sort((a, b) => b.length - a.length)
  for (const q of queues) q.sort(best)
  for (let i = 0; picked.length < limit && queues.some((q) => q.length > i); i++)
    for (const q of queues) if (q[i] && picked.length < limit) picked.push(q[i].id)
  return picked
}
