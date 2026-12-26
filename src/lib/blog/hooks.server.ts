// Hooks of the blog (collections/Posts): a published post (or one that was published) changed or deleted drops the
// cached /blog and the post's page, its old address too after a slug change, and «Читайте в блозі» on product pages
// (tag of ./productArticles.server; they refresh on their next visits). Skipped when the context sets
// disableRevalidate: scripts. A post published by the clock («Розклад публікації», a job) has no request to refresh
// from: lib/revalidateSelf asks the shop itself, after the save. Uses lib/revalidate.
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, PayloadRequest } from 'payload'

import { revalidatePath, revalidateTag } from '@/lib/revalidate'
import { revalidateSelf } from '@/lib/revalidateSelf.server'
import type { Post } from '@/payload-types'

export const PRODUCT_ARTICLES_TAG = 'product-articles'

function drop(req: PayloadRequest, slugs: (string | null | undefined)[]) {
  const paths = ['/blog', ...slugs.filter(Boolean).map((s) => `/blog/${s}`)]
  if (req.payloadAPI === 'local') {
    // The save is finished a moment later
    setTimeout(() => {
      void revalidateSelf(req.payload, { paths, tags: [PRODUCT_ARTICLES_TAG] })
    }, 1500)
    return
  }
  for (const p of paths) revalidatePath(p)
  revalidateTag(PRODUCT_ARTICLES_TAG, 'max')
}

export const revalidatePost: CollectionAfterChangeHook<Post> = ({ doc, previousDoc, req }) => {
  if (req.context.disableRevalidate) return doc
  if (doc._status === 'published' || previousDoc?._status === 'published')
    drop(req, [doc.slug, previousDoc?.slug !== doc.slug ? previousDoc?.slug : null])
  return doc
}

export const revalidatePostDelete: CollectionAfterDeleteHook<Post> = ({ doc, req }) => {
  if (req.context.disableRevalidate) return doc
  drop(req, [doc?.slug])
  return doc
}
