// Supplier price updates, the shared part (lib/suppliers/sync.server runs them, ./plan.server matches the rows): the
// supplier record, a planned change, the plan, a run's summary, name / SKU normalising and the price rule (as is or a
// markup, rounded the record's way, in kopecks). Pure.
import type { NewProduct } from './create.server'
import type { Columns, Format } from './parse.server'

export type SupplierDoc = {
  id: number
  name: string
  sourceUrl?: string | null
  format?: Format | null
  columns?: Columns | null
  matchByName?: boolean | null
  updatePrice?: boolean | null
  priceMode?: 'retail' | 'markup' | null
  markup?: number | null
  rounding?: 'none' | 'uah' | 'nine' | 'ten' | null
  maxJump?: number | null
  updateStock?: boolean | null
  stockWhenAvailable?: number | null
  missing?: 'keep' | 'zero' | null
  createNew?: boolean | null
  linked?: unknown
}

export type Change = {
  key: string
  kind: 'product' | 'variant'
  id: number
  productId: number
  title: string
  sku: string | null
  oldPrice: number | null
  newPrice: number | null
  oldStock: number | null
  newStock: number | null
  /** The price moves more than the allowed % — applied only when confirmed */
  suspicious: boolean
  /** Not in the supplier list any more (stock → 0) */
  missing: boolean
}

export type Plan = {
  format: string
  rows: number
  matched: number
  unchanged: number
  changes: Change[]
  notFound: { sku: string | null; name: string | null; price: number | null }[]
  /** Rows without a usable price (when prices are updated) */
  noPrice: number
  /** Draft products to create (with «Створювати нові товари»), at most MAX_NEW; newMore = how many wait for the next run */
  newProducts: NewProduct[]
  newMore: number
}

export type RunSummary = {
  at: string
  mode: 'preview' | 'manual' | 'auto'
  source: string
  rows: number
  matched: number
  changed: number
  applied: number
  held: number
  notFound: number
  created?: number
  error?: string
}

export const norm = (s?: string | null) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[\s ]+/g, ' ')
    .replace(/[«»"'’ʼ]/g, '')
    .trim()
export const normSku = (s?: string | null) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[\s ]/g, '')

/** The supplier's price (hryvnias) → our price in kopecks by the record's rule. */
export function retailPrice(
  s: Pick<SupplierDoc, 'priceMode' | 'markup' | 'rounding'>,
  supplierPrice: number,
): number {
  let uah = s.priceMode === 'markup' ? supplierPrice * (1 + (s.markup ?? 0) / 100) : supplierPrice
  switch (s.rounding ?? 'uah') {
    case 'uah':
      uah = Math.round(uah)
      break
    case 'ten':
      uah = Math.round(uah / 10) * 10
      break
    case 'nine':
      // Up to the next price ending in 9: 1 312 → 1 319, 1 320 → 1 329
      uah = Math.ceil((Math.round(uah) + 1) / 10) * 10 - 1
      break
    default:
      uah = Math.round(uah * 100) / 100
  }
  return Math.round(uah * 100)
}
