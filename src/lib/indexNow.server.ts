// IndexNow: when a product, category, blog post or page is published or changed, the shop tells Bing (and through
// it the other IndexNow engines; ChatGPT and Copilot search lean on Bing's index) within seconds instead of waiting
// for a crawl. One afterChange hook (indexNowHook) for those collections collects the addresses and sends them in
// one batch 15 s later. The key is derived from PAYLOAD_SECRET (no setting to lose) and served at /indexnow-key.txt
// (src/app/indexnow-key.txt/route.ts). Off on localhost, while the shop is closed or in «Режим демо» («Доступ до магазину»), with
// OUTBOUND_OFF and with INDEXNOW_OFF=1. Google doesn't use IndexNow: it reads the sitemap.
// Uses node:crypto, lib/categoryPath, lib/notify.server (outboundOff).
import { secretHash } from '@/lib/sign.server'
import type { CollectionAfterChangeHook, Payload } from 'payload'

import { categoryPath } from '@/lib/categoryPath'
import { logBlocked, outboundOff } from '@/lib/notify.server'

// The site address as lib/seo has it (not imported: lib/seo pulls the cached globals and with them the config)
const siteUrl = () =>
  (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')

export const indexNowKey = () => secretHash('indexnow').digest('hex').slice(0, 32)
export const KEY_PATH = '/indexnow-key.txt'

/** Real public address (not localhost) — IndexNow only makes sense there. */
export const indexNowLive = () => {
  const host = new URL(siteUrl()).hostname
  return (
    !/^(localhost|127\.|0\.0\.0\.0|\[::1\])/.test(host) &&
    !host.endsWith('.local') &&
    process.env.INDEXNOW_OFF !== '1'
  )
}

const pathOf = (collection: string, d: Record<string, unknown>): string | null => {
  const slug = typeof d.slug === 'string' ? d.slug : ''
  if (!slug) return null
  switch (collection) {
    case 'products':
      return `/products/${slug}`
    case 'categories':
      return categoryPath(slug, d.kind as string)
    case 'posts':
      return `/blog/${slug}`
    case 'pages':
      return slug === 'home' ? '/' : `/${slug}`
    default:
      return null
  }
}

const queue = new Set<string>()
let timer: ReturnType<typeof setTimeout> | null = null

async function flush(payload: Payload) {
  timer = null
  const urls = [...queue]
  queue.clear()
  if (!urls.length) return
  if (outboundOff()) return logBlocked(`IndexNow: ${urls.length} addresses`)
  const access = await payload
    .findGlobal({ slug: 'store-access', depth: 0, overrideAccess: true })
    .catch(() => null)
  if (
    (access as { closed?: boolean } | null)?.closed ||
    (access as { hideFromSearch?: boolean } | null)?.hideFromSearch
  )
    return
  const base = siteUrl()
  try {
    const r = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: new URL(base).hostname,
        key: indexNowKey(),
        keyLocation: `${base}${KEY_PATH}`,
        urlList: urls,
      }),
      signal: AbortSignal.timeout(15_000),
    })
    payload.logger.info(`IndexNow: ${urls.length} addresses → ${r.status}`)
  } catch (e) {
    payload.logger.warn(`IndexNow failed: ${(e as Error).message}`)
  }
}

/** afterChange for products, categories, posts, pages: a published version → its address goes to IndexNow. */
export const indexNowHook: CollectionAfterChangeHook = ({ doc, collection, req }) => {
  // A landing's page-builder draft (lib/admin/landingDraft.server) doesn't change the public page either
  if (!indexNowLive() || req.context.builderDraft) return doc
  const d = doc as Record<string, unknown>
  // Drafts (and autosaves) don't change the public page
  if (d._status && d._status !== 'published') return doc
  const path = pathOf(collection.slug, d)
  if (path) {
    queue.add(`${siteUrl()}${path}`)
    timer ??= setTimeout(() => void flush(req.payload), 15_000)
  }
  return doc
}
