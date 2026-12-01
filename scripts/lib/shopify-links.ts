// Shopify storefront URLs → this shop's paths, shared by the import scripts:
// /collections/x → /shop?category=x (or /shop when x isn't an imported category), /collections/all → /shop,
// /blogs/<blog>/<article> → /blog/<article>, /blogs/<blog> → /blog, /pages/x → /x, /products/x stays,
// shopify://collections/x and shopify://pages/x (theme editor links) likewise. Other URLs are returned as is.

export function shopifyPath(url: string, categoryHandles: Set<string>): string {
  const m = url.match(
    /^(?:shopify:\/\/|(?:https?:\/\/[^/]+\.myshopify\.com)?\/)(collections|blogs|pages|products)(?:\/([^?#]*))?([?#].*)?$/,
  )
  if (!m) return url
  const [, kind, rest = '', tail = ''] = m
  const parts = rest.split('/').filter(Boolean)
  switch (kind) {
    case 'collections':
      return parts[0] && categoryHandles.has(parts[0]) ? `/shop?category=${parts[0]}` : '/shop'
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
