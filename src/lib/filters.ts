// Product filters' pure logic, shared by the catalogue and search filters (components/filters/ProductFilters):
// FacetProduct (one product as the filters see it), matches (does a product pass a selection, optionally ignoring
// one group — for linked counts), selectionFrom / toQuery (the selection ⇄ the URL, lib/productFilters format plus
// the search page's ?category=) and countFacets (how many products each option would leave, against every other
// choice; the price range and the total). No React; uses lib/productFilters.
import { readFilters, type FilterSelection } from '@/lib/productFilters'

/** One product as the filters see it (price in UAH). */
export type FacetProduct = {
  form: string | null
  purpose: string[]
  features: string[]
  brands: string[]
  /** Non-brand category slugs (used by the search page's «Категорія»). */
  cats: string[]
  price: number | null
  available: boolean
  sale: boolean
  rating: number
  /** Variant option values «type:value» this product has in stock. */
  opts: string[]
}

type Sel = FilterSelection
/** The option groups shown as lists (checkboxes, chips, tiles). */
export type ListGroup = 'brand' | 'category' | 'form' | 'purpose' | 'features'
/** No filter chosen. */
export const EMPTY_SELECTION: Sel = { form: [], purpose: [], features: [], brand: [], category: [], opt: [], inStock: false, sale: false }
/** The URL parameters the filters own (a change drops them all, and the page number). */
const KEYS = ['form', 'purpose', 'features', 'brand', 'category', 'opt', 'min', 'max', 'stock', 'sale', 'rating', 'page']

type Skip = ListGroup | 'price' | 'stock' | 'sale' | 'rating' | `opt:${string}`
/** «kolir:chornyi» → «kolir». */
export const typeOf = (o: string) => o.slice(0, o.indexOf(':'))
/** Does the product pass the selection (with `skip`: ignoring that group, for its own counts)? */
export function matches(p: FacetProduct, s: Sel, skip?: Skip) {
  if (skip !== 'form' && s.form.length && !(p.form && s.form.includes(p.form))) return false
  if (skip !== 'purpose' && s.purpose.length && !s.purpose.some((v) => p.purpose.includes(v))) return false
  if (skip !== 'features' && s.features.length && !s.features.some((v) => p.features.includes(v))) return false
  if (skip !== 'brand' && s.brand.length && !s.brand.some((v) => p.brands.includes(v))) return false
  if (skip !== 'category' && s.category.length && !s.category.some((v) => p.cats.includes(v))) return false
  if (skip !== 'price' && s.min != null && (p.price ?? 0) < s.min) return false
  if (skip !== 'price' && s.max != null && (p.price ?? 0) > s.max) return false
  if (skip !== 'stock' && s.inStock && !p.available) return false
  if (skip !== 'sale' && s.sale && !p.sale) return false
  if (skip !== 'rating' && s.rating && p.rating < s.rating) return false
  // Variants: within a type any chosen value, every chosen type
  if (s.opt.length) {
    for (const t of new Set(s.opt.map(typeOf))) {
      if (skip === `opt:${t}`) continue
      if (!s.opt.some((o) => typeOf(o) === t && p.opts.includes(o))) return false
    }
  }
  return true
}

/** The selection in the URL (the search page also reads ?category=). */
export function selectionFrom(params: URLSearchParams, withCategory: boolean): Sel {
  const obj: Record<string, string | string[]> = {}
  for (const key of new Set(params.keys())) {
    const all = params.getAll(key)
    obj[key] = all.length > 1 ? all : all[0]
  }
  return { ...readFilters(obj), category: withCategory ? params.getAll('category') : [] }
}

/** The URL query for a selection, keeping the other parameters of `base` (and back to page 1). */
export function toQuery(base: URLSearchParams, s: Sel) {
  const next = new URLSearchParams(base.toString())
  for (const k of KEYS) next.delete(k)
  for (const g of ['brand', 'category', 'form', 'purpose', 'features', 'opt'] as const) for (const v of s[g]) next.append(g, v)
  if (s.min != null) next.set('min', String(s.min))
  if (s.max != null) next.set('max', String(s.max))
  if (s.inStock) next.set('stock', '1')
  if (s.sale) next.set('sale', '1')
  if (s.rating) next.set('rating', String(s.rating))
  return next.toString()
}

/** How many products each option would leave (each group against all the other choices), what exists at all
 * (`base`), the price range and histogram source, and the total under the whole selection. */
export function countFacets(products: FacetProduct[], s: Sel) {
  const tally = (skip: ListGroup, pick: (p: FacetProduct) => string[]) => {
    const m = new Map<string, number>()
    for (const p of products) if (matches(p, s, skip)) for (const v of pick(p)) m.set(v, (m.get(v) ?? 0) + 1)
    return m
  }
  // Every option that exists in this catalogue at all (no choice applied): the rest never show
  const baseTally = (pick: (p: FacetProduct) => string[]) => {
    const m = new Map<string, number>()
    for (const p of products) for (const v of pick(p)) m.set(v, (m.get(v) ?? 0) + 1)
    return m
  }
  const priced = products.filter((p) => matches(p, s, 'price') && p.price != null).map((p) => p.price!)
  const all = priced.length ? priced : products.map((p) => p.price).filter((v): v is number => v != null)
  return {
    brand: tally('brand', (p) => p.brands),
    category: tally('category', (p) => p.cats),
    form: tally('form', (p) => (p.form ? [p.form] : [])),
    purpose: tally('purpose', (p) => p.purpose),
    features: tally('features', (p) => p.features),
    stock: products.filter((p) => matches(p, s, 'stock') && p.available).length,
    sale: products.filter((p) => matches(p, s, 'sale') && p.sale).length,
    rating4: products.filter((p) => matches(p, s, 'rating') && p.rating >= 4).length,
    rating3: products.filter((p) => matches(p, s, 'rating') && p.rating >= 3).length,
    base: {
      brand: baseTally((p) => p.brands),
      category: baseTally((p) => p.cats),
      form: baseTally((p) => (p.form ? [p.form] : [])),
      purpose: baseTally((p) => p.purpose),
      features: baseTally((p) => p.features),
    },
    prices: priced,
    // Per variant type: how many products each value would leave (against every other choice)
    variant: (type: string) => {
      const m = new Map<string, number>()
      for (const p of products) if (matches(p, s, `opt:${type}`)) for (const o of p.opts) if (typeOf(o) === type) m.set(o.slice(type.length + 1), (m.get(o.slice(type.length + 1)) ?? 0) + 1)
      return m
    },
    variantBase: (type: string) => {
      const m = new Map<string, number>()
      for (const p of products) for (const o of p.opts) if (typeOf(o) === type) m.set(o.slice(type.length + 1), (m.get(o.slice(type.length + 1)) ?? 0) + 1)
      return m
    },
    allPrices: products.map((p) => p.price).filter((v): v is number => v != null),
    anyRated: products.some((p) => p.rating > 0),
    floor: all.length ? Math.floor(Math.min(...all)) : 0,
    ceil: all.length ? Math.ceil(Math.max(...all)) : 0,
    total: products.filter((p) => matches(p, s)).length,
  }
}
