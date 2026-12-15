// /robots.txt: search engines may index the shop, but not the admin, the API, checkout, the buyer's cabinet, the
// search results or the auth pages; product photos (/api/media/file/) stay open for Google Images and rich results.
// The sitemap is /sitemap.xml at the site address NEXT_PUBLIC_SERVER_URL (no «Host»: Yandex-only, obsolete). AI
// assistants' bots get their own group, allowed or blocked in «Пошукові системи й ШІ».
// While the shop is closed («Доступ до магазину», lib/storeAccess.server) — «Disallow: /» for everyone, no sitemap.
// «Режим демо» (hideFromSearch): search engines may still crawl — they must read the pages' X-Robots-Tag noindex
// (src/proxy.ts), a blocked page linked from elsewhere could be listed by its address — but get no sitemap; AI bots are blocked.
import type { MetadataRoute } from 'next'

import { getStoreAccess } from '@/lib/storeAccess.server'
import { getCachedGlobal } from '@/utilities/getGlobals'

// AI assistants' crawlers (search and answers: OpenAI, Perplexity, Anthropic, Apple, Common Crawl; Google-Extended =
// Gemini). Each gets its own group: «Пошукові системи й ШІ» allows them the shop (same closed paths as everybody)
// or blocks them. Google's own AI answers come from Googlebot (the * group).
const AI_BOTS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
]

export const dynamic = 'force-dynamic'

export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
  const access = await getStoreAccess().catch(() => null)
  if (access?.closed) return { rules: [{ userAgent: '*', disallow: '/' }] }
  const hidden = !!access?.hideFromSearch
  const closedPaths = [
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
  ]
  const blockAi =
    hidden || (await getCachedGlobal('search-engines', 0)().catch(() => null))?.aiBots === 'block'
  return {
    rules: [
      { userAgent: '*', allow: ['/', '/api/media/file/'], disallow: closedPaths },
      blockAi
        ? { userAgent: AI_BOTS, disallow: '/' }
        : {
            userAgent: AI_BOTS,
            allow: ['/', '/api/media/file/', '/llms.txt'],
            disallow: closedPaths,
          },
    ],
    ...(hidden ? {} : { sitemap: `${base}/sitemap.xml` }),
  }
}
