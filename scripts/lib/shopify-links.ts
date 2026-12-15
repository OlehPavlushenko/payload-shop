// Shopify storefront URLs → this shop's paths, shared by the import scripts:
// /collections/x → /shop?category=x (or /shop when x isn't an imported category), /collections/all → /shop,
// /collections → /categories (the category list page), collections built here as CMS pages
// (COLLECTION_PAGES: /collections/brands → /brands),
// /blogs/<blog>/<article> → /blog/<article>, /blogs/<blog> → /blog, /pages/x → /x, /products/x stays,
// shopify://collections/x and shopify://pages/x (theme editor links) likewise. Other URLs are returned as is.

/** Shopify collections that are CMS pages here (the theme's collection.brand template → the `brands` page). */
export const COLLECTION_PAGES: Record<string, string> = { brands: '/brands' }

import { categoryPath } from '../../src/lib/categoryPath'
import { BRAND_CATEGORIES } from '../../src/lib/productFilters'

export function shopifyPath(url: string, categoryHandles: Set<string>): string {
  const m = url.match(
    /^(?:shopify:\/\/|(?:https?:\/\/[^/]+\.myshopify\.com)?\/)(collections|blogs|pages|products)(?:\/([^?#]*))?([?#].*)?$/,
  )
  if (!m) return url
  const [, kind, rest = '', tail = ''] = m
  const parts = rest.split('/').filter(Boolean)
  switch (kind) {
    case 'collections':
      if (!parts[0]) return '/categories'
      if (COLLECTION_PAGES[parts[0]]) return COLLECTION_PAGES[parts[0]]
      return categoryHandles.has(parts[0])
        ? categoryPath(parts[0], BRAND_CATEGORIES.includes(parts[0]) ? 'brand' : null)
        : '/shop'
    case 'blogs':
      return `/blog${parts[1] ? `/${parts[1]}` : ''}`
    case 'pages':
      return `/${parts[0] ?? ''}${tail}`
    default:
      return `/products/${parts[0] ?? ''}${tail}`
  }
}

/** Rewrites href="…" Shopify links inside an HTML string. */
export function rewriteShopifyLinks(html: string, categoryHandles: Set<string>): string {
  return html.replace(/href="([^"]+)"/g, (whole, href: string) => {
    const path = shopifyPath(href, categoryHandles)
    return path === href ? whole : `href="${path}"`
  })
}
