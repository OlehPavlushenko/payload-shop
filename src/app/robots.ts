// /robots.txt: search engines may index the shop, but not the admin, the API, checkout, the buyer's cabinet, the
// search results or the auth pages; product photos (/api/media/file/) stay open for Google Images and rich results.
// The sitemap is /sitemap.xml at the site address NEXT_PUBLIC_SERVER_URL (no «Host»: Yandex-only, obsolete). AI
// assistants' bots get their own groups (search / training), allowed, search-only or blocked in «Пошукові системи й ШІ».
// While the shop is closed («Доступ до магазину», lib/storeAccess.server) — «Disallow: /» for everyone, no sitemap.
// «Режим демо» (hideFromSearch): search engines may still crawl — they must read the pages' X-Robots-Tag noindex
// (src/proxy.ts), a blocked page linked from elsewhere could be listed by its address — but get no sitemap; AI bots are blocked.
import type { MetadataRoute } from 'next'

import { guestMode } from '@/lib/guest'
import { getStoreAccess } from '@/lib/storeAccess.server'
import { getCachedGlobal } from '@/utilities/getGlobals'

// AI assistants' crawlers, in two groups. Search / answer bots fetch pages to cite them in an AI answer (they bring
// visitors); training bots collect text for models (no visitors; Google-Extended = Gemini). «Пошукові системи й ШІ»
// allows both (same closed paths as everybody), only the search ones, or none. Google's own AI answers come from
// Googlebot (the * group).
const SEARCH_BOTS = [
  'OAI-SearchBot',
  'ChatGPT-User',
  'PerplexityBot',
  'Perplexity-User',
  'Claude-SearchBot',
  'Claude-User',
]
const TRAINING_BOTS = ['GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'CCBot']

export const dynamic = 'force-dynamic'

export default async function robots(): Promise<MetadataRoute.Robots> {
  const base = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
  const access = await getStoreAccess().catch(() => null)
  if (access?.closed) return { rules: [{ userAgent: '*', disallow: '/' }] }
  const hidden = !!access?.hideFromSearch
  const closedPaths = [
    // The guest copy sends everybody to its login page: robots must read the noindex there (lib/guest)
    ...(guestMode() ? [] : ['/admin']),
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
  const mode = hidden
    ? 'block'
    : ((await getCachedGlobal('search-engines', 0)().catch(() => null))?.aiBots ?? 'allow')
  const open = (userAgent: string[]) => ({
    userAgent,
    allow: ['/', '/api/media/file/', '/llms.txt'],
    disallow: closedPaths,
  })
  const shut = (userAgent: string[]) => ({ userAgent, disallow: '/' })
  const aiRules =
    mode === 'block'
      ? [shut([...SEARCH_BOTS, ...TRAINING_BOTS])]
      : mode === 'search'
        ? [open(SEARCH_BOTS), shut(TRAINING_BOTS)]
        : [open([...SEARCH_BOTS, ...TRAINING_BOTS])]
  return {
    rules: [
      { userAgent: '*', allow: ['/', '/api/media/file/'], disallow: closedPaths },
      ...aiRules,
    ],
    ...(hidden ? {} : { sitemap: `${base}/sitemap.xml` }),
  }
}
