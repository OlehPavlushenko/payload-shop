// /robots.txt: search engines may index the shop, but not the admin, the API, checkout, the buyer's cabinet, the
// search results or the auth pages; product photos (/api/media/file/) stay open for Google Images and rich results.
// The sitemap is /sitemap.xml at the site address NEXT_PUBLIC_SERVER_URL (no «Host»: Yandex-only, obsolete).
import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/api/media/file/'],
        disallow: [
          '/admin',
          '/api',
          '/next',
          '/checkout',
          '/account',
          '/orders',
          '/login',
          '/create-account',
          '/logout',
          '/forgot-password',
          '/reset-password',
          '/verify-email',
          '/search',
          '/wishlist',
          '/find-order',
          '/discount',
        ],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
  }
}
