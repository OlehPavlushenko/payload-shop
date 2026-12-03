// /robots.txt: search engines may index the shop, but not the admin, the API, checkout, the buyer's cabinet, the
// search results or the auth pages; product photos (/api/media/file/) stay open for Google Images and rich results.
// The sitemap is /sitemap.xml at the site address NEXT_PUBLIC_SERVER_URL (no «Host»: Yandex-only, obsolete).
// While the shop is closed («Доступ до магазину», lib/storeAccess.server) — «Disallow: /» for everyone, no sitemap.
import type { MetadataRoute } from 'next'

import { getStoreAccess } from '@/lib/storeAccess.server'

export const dynamic = 'force-dynamic'

export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
  if ((await getStoreAccess().catch(() => null))?.closed) return { rules: [{ userAgent: '*', disallow: '/' }] }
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
