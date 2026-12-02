// /robots.txt: search engines may index the shop, but not the admin, API, checkout, the buyer's account or the
// search results; the sitemap is /sitemap.xml. The site address is NEXT_PUBLIC_SERVER_URL.
import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
  return {
    host: base,
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/api', '/next', '/checkout', '/account', '/orders', '/login', '/create-account', '/logout', '/search', '/wishlist', '/find-order'],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  }
}
