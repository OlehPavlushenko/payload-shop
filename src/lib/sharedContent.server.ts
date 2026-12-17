// Which «Спільні блоки» (collections/SharedContent) a page shows, and the page's FAQ and texts put together: the
// page's own content first-class, shared pieces before or after it by their «position» and «order». A category
// or product with «Без загальних текстів магазину» gets only its own. Targets: all categories (not brands), all
// brand pages, chosen categories / brands (+ their sub-categories), all products, products of chosen categories
// (+ sub-categories), chosen products. If the shop has no shared blocks at all, categories fall back to
// FALLBACK_FAQ (the theme's collection FAQ) so a fresh shop isn't empty. Server only; Payload Local API and the
// category tree (lib/categoryTree).
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { cache } from 'react'

import { getCategoryTree } from '@/lib/categoryTree'
import type { SharedContent } from '@/payload-types'

export type FaqItem = { id?: string | null; question: string; answer: string }
export type TextPiece = { id: string; heading?: string | null; text: string }

/** The theme's collection FAQ: used only while no «Спільні блоки» exist (scripts/seed-shared-content.ts saves it as one). */
export const FALLBACK_FAQ: FaqItem[] = [
  {
    question: 'Як обрати програму?',
    answer:
      'Напишіть нам: консультант підбере продукти під вашу мету — детокс, імунітет, вага чи догляд.',
  },
  {
    question: 'Скільки триває доставка?',
    answer:
      'Зазвичай 1–3 робочі дні по Україні. Після відправлення надішлемо номер ТТН на пошту й у Telegram.',
  },
  {
    question: 'Чи можна повернути товар?',
    answer: 'Так, протягом 14 днів, якщо товар не використовувався.',
  },
]

const allShared = cache(async () => {
  const payload = await getPayload({ config: configPromise })
  const { docs, totalDocs } = await payload.find({
    collection: 'shared-content',
    where: { enabled: { equals: true } },
    pagination: false,
    depth: 0,
    sort: ['order', 'createdAt'],
    overrideAccess: true,
  })
  const any =
    totalDocs > 0 ||
    (await payload.count({ collection: 'shared-content', overrideAccess: true })).totalDocs > 0
  return { docs, any }
})

const ids = (v: SharedContent['categories'] | SharedContent['products']) =>
  (v ?? []).map((x) => (typeof x === 'object' && x ? x.id : (x as number)))

/** A category id and all its ancestors (for «with sub-categories» matching). */
async function withAncestors(categoryIds: number[]) {
  const tree = await getCategoryTree()
  const out = new Set<number>()
  for (let id of categoryIds) {
    let guard = 0
    while (id && !out.has(id) && guard++ < 20) {
      out.add(id)
      id = tree.byId.get(id)?.parent ?? 0
    }
  }
  return out
}

type Resolved = {
  faqBefore: FaqItem[]
  faqAfter: FaqItem[]
  textBefore: TextPiece[]
  textAfter: TextPiece[]
  any: boolean
}

function collect(pieces: SharedContent[]): Resolved {
  const r: Resolved = { faqBefore: [], faqAfter: [], textBefore: [], textAfter: [], any: true }
  for (const p of pieces) {
    const before = p.position === 'before'
    if (p.kind === 'faq') {
      const items = (p.faq ?? [])
        .filter((q) => q.question && q.answer)
        .map((q) => ({ id: `s${p.id}-${q.id}`, question: q.question, answer: q.answer }))
      ;(before ? r.faqBefore : r.faqAfter).push(...items)
    } else if (p.text?.trim()) {
      ;(before ? r.textBefore : r.textAfter).push({
        id: `s${p.id}`,
        heading: p.heading,
        text: p.text,
      })
    }
  }
  return r
}

/** Shared pieces for a category page (a brand page if its kind is «brand»). */
export async function sharedForCategory(category: {
  id: number
  kind?: string | null
  noShared?: boolean | null
}): Promise<Resolved> {
  const { docs, any } = await allShared()
  if (category.noShared) return { ...collect([]), any }
  const up = await withAncestors([category.id])
  const brand = category.kind === 'brand'
  const pieces = docs.filter((d) => {
    if (d.target === 'all-categories') return !brand
    if (d.target === 'all-brands') return brand
    if (d.target === 'categories') {
      const chosen = ids(d.categories)
      return d.withChildren ? chosen.some((c) => up.has(c)) : chosen.includes(category.id)
    }
    return false
  })
  return { ...collect(pieces), any }
}

/** Shared pieces for a product page. */
export async function sharedForProduct(product: {
  id: number
  categories?: unknown[] | null
  noShared?: boolean | null
}): Promise<Resolved> {
  const { docs, any } = await allShared()
  if (product.noShared) return { ...collect([]), any }
  const own = (product.categories ?? [])
    .map((c) => (typeof c === 'object' && c ? (c as { id: number }).id : (c as number)))
    .filter(Boolean)
  const up = await withAncestors(own)
  const pieces = docs.filter((d) => {
    if (d.target === 'all-products') return true
    if (d.target === 'products') return ids(d.products).includes(product.id)
    if (d.target === 'products-in') {
      const chosen = ids(d.categories)
      return d.withChildren ? chosen.some((c) => up.has(c)) : chosen.some((c) => own.includes(c))
    }
    return false
  })
  return { ...collect(pieces), any }
}

/** Own + shared FAQ in page order. */
export const mergeFaq = (own: FaqItem[] | null | undefined, s: Resolved) => [
  ...s.faqBefore,
  ...(own ?? []).filter((q) => q.question && q.answer),
  ...s.faqAfter,
]
