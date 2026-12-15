// The product page (/products/<slug>) is cached HTML (ISR, app/(app)/products/[slug]/page.tsx): rendered once, then
// served to everyone until something it shows changes. This drops it:
// - refreshProductPages(['slug', …]) — those products: the product's own save (price, text, photos, stock — a sale's
//   stock goes through payload.update too), a variant, a review;
// - refreshProductPages() — every product page: categories (crumbs, brand), discounts, shared texts, settings globals.
// A dropped page is rendered again on its next visit. Pages also refresh by time (the page's `revalidate`), which
// covers what shows on many pages at once (other products' cards in «Схожі» / «Купують разом», co-purchases).
// Skipped when context.disableRevalidate is set (scripts outside Next; they call /next/revalidate with «/», which
// refreshes every page) and outside a Next request (revalidatePath throws there). Uses next/cache.
import { revalidatePath } from '@/lib/revalidate'
import type { Payload } from 'payload'

/** Pass the slugs (empty / null ones are ignored) or nothing for every product page. */
export function refreshProductPages(slugs?: (string | null | undefined)[]) {
  try {
    if (!slugs) {
      revalidatePath('/products/[slug]', 'page')
      return
    }
    for (const slug of new Set(slugs.filter((s): s is string => !!s)))
      revalidatePath(`/products/${slug}`)
  } catch {
    // outside a Next request (a script): nothing cached here to drop
  }
}

const idOf = (v: unknown) =>
  (v && typeof v === 'object' ? (v as { id?: number }).id : (v as number | null | undefined)) ??
  null

/** The slug of a product given as an id or a populated doc (for variants and reviews, which point at their product). */
export async function productSlugOf(payload: Payload, product: unknown): Promise<string | null> {
  if (
    product &&
    typeof product === 'object' &&
    typeof (product as { slug?: unknown }).slug === 'string'
  )
    return (product as { slug: string }).slug
  const id = idOf(product)
  if (!id) return null
  const doc = await payload
    .findByID({
      collection: 'products',
      id,
      depth: 0,
      draft: false,
      overrideAccess: true,
      select: { slug: true },
    })
    .catch(() => null)
  return doc?.slug ?? null
}

type HookArgs = {
  doc?: unknown
  previousDoc?: unknown
  req: { context: Record<string, unknown>; payload: Payload }
}

/** afterChange / afterDelete for a collection whose docs point at a product (field `product`): refresh that page. */
export const refreshProductOf =
  (field = 'product') =>
  async ({ doc, previousDoc, req }: HookArgs) => {
    if (!req.context.disableRevalidate) {
      const pick = (d: unknown) =>
        d && typeof d === 'object' ? (d as Record<string, unknown>)[field] : null
      const slugs = await Promise.all(
        [pick(doc), pick(previousDoc)].filter(Boolean).map((p) => productSlugOf(req.payload, p)),
      )
      refreshProductPages(slugs)
    }
    return doc
  }

/** afterChange / afterDelete for anything shown on every product page. */
export const refreshAllProductPages = ({ doc, req }: HookArgs) => {
  if (!req.context.disableRevalidate) refreshProductPages()
  return doc
}
