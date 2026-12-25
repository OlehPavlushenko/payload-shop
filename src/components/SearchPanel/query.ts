// Server-side product search shared by the search panel's live results (/next/search) and the /search page:
// builds the Payload `where` for a query (title in several letter cases, because SQLite LIKE ignores case
// only for Latin letters, plus products of categories whose title matches), and the card fields to select.
// Uses the Payload Local API types only.
import type { Payload, Where } from 'payload'

import type { Category, Media, Product } from '@/payload-types'

/** The fields components/ProductCard needs. */
export const cardSelect = {
  title: true,
  slug: true,
  gallery: true,
  categories: true,
  priceInUAH: true,
  enableVariants: true,
  inventory: true,
  createdAt: true,
  isNew: true,
} as const

/** With depth 1, the categories a card links carry only what cards read (brand line, «Хіт», promo badges) — not
 * their texts, FAQ and blocks (KBs each, times every card). Pass with any product query that selects categories. */
export const cardPopulate = { categories: { title: true, slug: true, kind: true } } as const

/** «колаген» → колаген, Колаген, КОЛАГЕН (and the text as typed). */
export function caseVariants(q: string): string[] {
  const lower = q.toLocaleLowerCase('uk')
  const cap = lower.charAt(0).toLocaleUpperCase('uk') + lower.slice(1)
  return [...new Set([q, lower, cap, q.toLocaleUpperCase('uk')])]
}

/** Categories whose title contains the query (any case). */
export async function matchingCategories(payload: Payload, q: string, limit = 5) {
  const { docs } = await payload.find({
    collection: 'categories',
    depth: 2,
    overrideAccess: true,
    limit,
    pagination: false,
    where: { or: caseVariants(q).map((v) => ({ title: { like: v } })) },
    select: { title: true, slug: true, kind: true },
  })
  return docs
}

/** Published products whose title matches, or that are in one of `categoryIds`. */
export function productWhere(q: string, categoryIds: (number | string)[]): Where {
  return {
    and: [
      { _status: { equals: 'published' } },
      {
        or: [
          ...caseVariants(q).map((v) => ({ title: { like: v } })),
          ...(categoryIds.length ? [{ categories: { in: categoryIds } }] : []),
        ],
      },
    ],
  }
}

// Only what ProductCard reads: two images with url/alt/size and the first photo of each colour (the swatches under the
// price, components/product/variantPhotos), categories as {id, slug}.
export function trimCard(p: Partial<Product>) {
  const seen = new Set<number>()
  const gallery = (p.gallery ?? []).flatMap((g, i) => {
    const m = g.image as Media | number | null
    if (!m || typeof m !== 'object' || !m.url) return []
    const o = g.variantOption && typeof g.variantOption === 'object' ? g.variantOption : null
    const colour = !!p.enableVariants && !!o && !seen.has(o.id)
    if (o && colour) seen.add(o.id)
    if (i > 1 && !colour) return []
    const image = {
      id: m.id,
      url: m.url,
      alt: m.alt,
      width: m.width,
      height: m.height,
      ...(colour ? { thumbnailURL: m.thumbnailURL } : {}),
    }
    return [
      {
        id: g.id,
        image,
        ...(o && colour
          ? {
              variantOption: {
                id: o.id,
                label: o.label,
                swatch: o.swatch,
                ...(o.variantType
                  ? {
                      variantType:
                        typeof o.variantType === 'object' ? o.variantType.id : o.variantType,
                    }
                  : {}),
              },
            }
          : {}),
      },
    ]
  })
  const categories = (p.categories ?? []).map((c) =>
    c && typeof c === 'object' ? { id: (c as Category).id, slug: (c as Category).slug } : c,
  )
  return { ...p, gallery, categories }
}
