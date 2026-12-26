// The bundle builder's shapes and small helpers shared by its parts: the product / variant cards the page passes in,
// a unit of the set as shown, the session-storage keys of the draft, set arithmetic (minus), plural «товар».
// Uses lib/bundles (itemKey, BundleItem, BundleGift).
import { itemKey, type BundleGift, type BundleItem } from '@/lib/bundles'

export type BundleProduct = {
  id: number
  title: string
  slug: string
  image: string | null
  price: number
  rating: number
  inStock: boolean
  /** Has an old price and the shop has a discount ceiling: counts in the set, gets nothing more. */
  locked?: boolean
  /** A short text for the quick look (the product's SEO description). */
  text: string
  categories: number[]
  /** Its variants when the builder takes products with variants (price = the cheapest, «від»). */
  variants: BundleVariant[]
}
export type BundleVariant = {
  id: number
  label: string
  price: number
  inStock: boolean
  image: string | null
}
/** A unit in the set as shown: the product, its variant, the price and the name with the variant. */
export type Unit = BundleItem & {
  p: BundleProduct
  v: BundleVariant | null
  price: number
  title: string
  image: string | null
}
export type BundleTab = { id: number; title: string; count: number }
export type BundlePresetView = { title: string; products: number[] }

export const DRAFT = (slug: string) => `bh-bundle-draft-${slug}`
export const GIFT_DRAFT = (slug: string) => `bh-bundle-gift-${slug}`
/** a minus b, counting repeats (what an edit added or took away). */
export const minus = (a: BundleItem[], b: BundleItem[]) => {
  const left = new Map<string, number>()
  for (const i of b) left.set(itemKey(i), (left.get(itemKey(i)) ?? 0) + 1)
  return a.filter((i) => {
    const n = left.get(itemKey(i)) ?? 0
    if (n > 0) left.set(itemKey(i), n - 1)
    return n === 0
  })
}
export const toItems = (c: { products: number[]; variants?: (number | null)[] }): BundleItem[] =>
  c.products.map((product, i) => ({ product, variant: c.variants?.[i] ?? null }))
export const sameGift = (a: BundleGift | null, b: BundleGift | null) =>
  (a?.wrap ?? null) === (b?.wrap ?? null) && (a?.card ?? '') === (b?.card ?? '') && !!a === !!b
export const items = (n: number) => (n === 1 ? 'товар' : n >= 2 && n <= 4 ? 'товари' : 'товарів')
