// The quiz's ranking (Підбір за 30 секунд, globals/Quiz): every chosen answer adds points to the products it fits —
// a matching «Для чого» +3, «Форма випуску» +2, «Особливості» +1 — a price over an answer's limit rules a product
// out, and the rating breaks ties. Also «чому саме це»: the matched values as a short line. Plain TypeScript,
// shared by the /quiz page (client) and tests; labels from lib/productFilters.
import { FEATURE_OPTIONS, FORM_OPTIONS, PURPOSE_OPTIONS } from './productFilters'

export type QuizAnswer = {
  label: string
  purposes?: string[] | null
  forms?: string[] | null
  features?: string[] | null
  maxPrice?: number | null
}
export type QuizProduct = {
  id: number
  title: string
  slug: string
  image: string | null
  price: number // kopecks
  old: number | null
  purpose: string[]
  form: string | null
  features: string[]
  rating: number
  variants: boolean
}
export type Ranked = QuizProduct & { score: number; why: string }

const label = (list: { value: string; label: string }[], v: string) =>
  list.find((o) => o.value === v)?.label ?? v

export function rankProducts(
  products: QuizProduct[],
  answers: QuizAnswer[],
  count: number,
): Ranked[] {
  const out: Ranked[] = []
  for (const p of products) {
    let score = 0
    let out_ = false
    const why = new Set<string>()
    for (const a of answers) {
      for (const v of a.purposes ?? []) {
        if (p.purpose.includes(v)) {
          score += 3
          why.add(label(PURPOSE_OPTIONS, v))
        }
      }
      if (p.form && (a.forms ?? []).includes(p.form)) {
        score += 2
        why.add(label(FORM_OPTIONS, p.form))
      }
      for (const v of a.features ?? []) {
        if (p.features.includes(v)) {
          score += 1
          why.add(label(FEATURE_OPTIONS, v))
        }
      }
      if (a.maxPrice && p.price > a.maxPrice * 100) out_ = true
    }
    if (out_ || score === 0) continue
    out.push({ ...p, score: score + p.rating * 0.2, why: [...why].slice(0, 3).join(' · ') })
  }
  return out.sort((a, b) => b.score - a.score || a.price - b.price).slice(0, count)
}

// Does a product fit one answer? An answer without any values («Неважливо») fits everything.
function fitsAnswer(p: QuizProduct, a: QuizAnswer): boolean {
  if (a.purposes?.length && !a.purposes.some((v) => p.purpose.includes(v))) return false
  if (a.forms?.length && !(p.form && a.forms.includes(p.form))) return false
  if (a.features?.length && !a.features.some((v) => p.features.includes(v))) return false
  if (a.maxPrice && p.price > a.maxPrice * 100) return false
  return true
}

// Answers worth offering after the ones already given: those at least one product fits together with every earlier
// answer — so «Втома» is never followed by «Крем, гель, скраб» when the shop has no such product for energy.
// If nothing would be left, every answer is offered (the ranking then still picks the closest products).
export function answersThatFit(
  products: QuizProduct[],
  given: QuizAnswer[],
  options: QuizAnswer[],
): boolean[] {
  const pool = products.filter((p) => given.every((a) => fitsAnswer(p, a)))
  const fit = options.map((a) => pool.some((p) => fitsAnswer(p, a)))
  return fit.some(Boolean) ? fit : options.map(() => true)
}
