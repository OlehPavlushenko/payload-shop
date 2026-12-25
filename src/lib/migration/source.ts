// «Переїзд»: the plain catalogue read from an old shop's export (lib/migration/read.server and its readers) — the
// item, category and product shapes, the kinds of export, and the cell helpers they share (text of an XML node,
// kopecks from a price cell, a list of photo URLs). lib/suppliers/parse.server money.
import { money } from '@/lib/suppliers/parse.server'

export type Param = { name: string; value: string; unit?: string }

export type Seo = { title: string | null; description: string | null }

/** One sellable row of the old shop (a product, or one variant of it). */
export type SourceItem = {
  key: string
  group?: string | null
  title: string
  sku?: string | null
  price: number | null // kopecks
  oldPrice?: number | null
  stock: number | null
  available: boolean | null
  description?: string | null
  pictures: string[]
  vendor?: string | null
  /** The category: its key in `categories`, or a path of names («Догляд > Обличчя») */
  categoryKey?: string | null
  categoryPath?: string[]
  url?: string | null
  params: Param[]
  /** Variant values named by the source (WooCommerce attributes); else found from differing params */
  variantValues?: Param[]
  /** WooCommerce: the parent row of variations (holds the title, text and photos) */
  isParent?: boolean
  /** The old address's last part, kept as ours; the search title / text; hidden there = a draft here (Weblium) */
  slug?: string | null
  seo?: Seo
  hidden?: boolean
}

export type SourceCategory = {
  key: string
  title: string
  parentKey?: string | null
  url?: string | null
}

/** A product to make: one item, or a group of variants. */
export type SourceProduct = {
  key: string
  title: string
  sku?: string | null
  description?: string | null
  pictures: string[]
  vendor?: string | null
  categoryKey?: string | null
  categoryPath?: string[]
  urls: string[]
  slug?: string | null
  seo?: Seo
  hidden?: boolean
  params: Param[]
  price: number | null
  oldPrice?: number | null
  stock: number
  options: { name: string; values: string[] }[]
  variants: {
    key: string
    values: string[]
    price: number
    oldPrice?: number | null
    stock: number
    sku?: string | null
  }[]
}

export type SourceKind = 'yml' | 'prom' | 'horoshop' | 'woocommerce' | 'weblium' | 'table'
export type Catalogue = {
  kind: SourceKind
  shop?: string | null
  currency?: string | null
  categories: SourceCategory[]
  products: SourceProduct[]
  warnings: string[]
}

const KIND_LABEL: Record<SourceKind, string> = {
  yml: 'YML-фід (Prom, Horoshop, Rozetka…)',
  prom: 'Експорт Prom.ua',
  horoshop: 'Експорт Horoshop',
  woocommerce: 'Експорт WooCommerce',
  weblium: 'Експорт Weblium',
  table: 'Таблиця товарів',
}
export const kindLabel = (k: SourceKind) => KIND_LABEL[k]

export const text = (v: unknown): string | null => {
  if (v == null) return null
  if (typeof v === 'object') {
    const t = (v as Record<string, unknown>)['#text']
    return t == null ? null : String(t).trim() || null
  }
  return String(v).trim() || null
}
export const kop = (v: unknown) => {
  const n = money(v)
  return n == null || n < 0 ? null : Math.round(n * 100)
}
export const urlList = (v: unknown) =>
  String(v ?? '')
    .split(/[\s,;|]+/)
    .map((u) => u.trim())
    .filter((u) => /^https?:\/\//i.test(u))
