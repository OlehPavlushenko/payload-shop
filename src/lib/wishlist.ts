// The «Обране» list shape shared by the browser store (components/Wishlist/store) and the account copy
// (/next/wishlist): cleaning untrusted input and merging two lists. Plain functions, no dependencies.
export type WishlistItem = {
  id: number | string
  slug: string
  title?: string
  /** A small image URL, for the toast. */
  image?: string | null
}

export const WISHLIST_MAX = 100

const str = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max ? v : undefined)

/** Keeps only well-formed items (id, slug, title, image), no duplicates, at most WISHLIST_MAX. */
export function cleanWishlist(input: unknown): WishlistItem[] {
  if (!Array.isArray(input)) return []
  const seen = new Set<string>()
  const out: WishlistItem[] = []
  for (const raw of input) {
    if (!raw || typeof raw !== 'object') continue
    const r = raw as Record<string, unknown>
    const id =
      typeof r.id === 'number' || (typeof r.id === 'string' && r.id.length <= 64) ? r.id : null
    const slug = str(r.slug, 200)
    if (id === null || !slug || seen.has(String(id))) continue
    seen.add(String(id))
    const title = str(r.title, 300)
    const image = str(r.image, 1000)
    out.push({ id, slug, ...(title ? { title } : {}), ...(image ? { image } : {}) })
    if (out.length >= WISHLIST_MAX) break
  }
  return out
}

/** `first` in its order, then the items of `second` it lacks. */
export function mergeWishlists(first: WishlistItem[], second: WishlistItem[]): WishlistItem[] {
  return cleanWishlist([...first, ...second])
}
