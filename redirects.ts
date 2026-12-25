// Next.js redirects (next.config.ts): old Internet Explorer → a notice page, and a shop moving from Shopify keeps
// its links and search positions — Shopify's paths go permanently (308) to ours: /collections/all → /shop,
// /collections/brands → /brands, /collections/<handle> → /catalog/<handle> (a brand then → /brands/<handle>), /pages/<handle> → /<handle>,
// /blogs/<blog>/<article> → /blog/<article>, /blogs/<blog> → /blog, /cart → /checkout, /account/login → /login,
// /account/register → /create-account. Product URLs are the same (/products/<handle>). Redirects a manager adds
// in the admin («Переадресації») are applied by src/proxy.ts.
import type { NextConfig } from 'next'

export const redirects: NextConfig['redirects'] = async () => {
  const internetExplorerRedirect = {
    destination: '/ie-incompatible.html',
    has: [
      {
        type: 'header' as const,
        key: 'user-agent',
        value: '(.*Trident.*)', // all ie browsers
      },
    ],
    permanent: false,
    source: '/:path((?!ie-incompatible.html$).*)', // all pages except the incompatibility page
  }

  const shopify = [
    // The home page is a page of the admin with the address «home»
    { source: '/home', destination: '/' },
    { source: '/collections/all', destination: '/shop' },
    { source: '/collections/brands', destination: '/brands' },
    { source: '/collections/:handle/products/:product', destination: '/products/:product' },
    { source: '/collections/:handle', destination: '/catalog/:handle' },
    { source: '/collections', destination: '/categories' },
    { source: '/pages/:handle', destination: '/:handle' },
    { source: '/blogs/:blog/tagged/:tag', destination: '/blog' },
    { source: '/blogs/:blog/:article', destination: '/blog/:article' },
    { source: '/blogs/:blog', destination: '/blog' },
    // Typed by hand or linked from old sites: the catalogue itself lives at /shop
    { source: '/catalog', destination: '/shop' },
    { source: '/cart', destination: '/checkout' },
    { source: '/account/login', destination: '/login' },
    { source: '/account/register', destination: '/create-account' },
  ].map((r) => ({ ...r, permanent: true }))

  return [internetExplorerRedirect, ...shopify]
}
