// Hooks of the blog (collections/Posts): a published post (or one that was published) changed or deleted drops the
// cached /blog and the post's page, its old address too after a slug change (skipped when the context sets
// disableRevalidate: scripts). Uses lib/revalidate.
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook } from 'payload'

import { revalidatePath } from '@/lib/revalidate'
import type { Post } from '@/payload-types'

export const revalidatePost: CollectionAfterChangeHook<Post> = ({
  doc,
  previousDoc,
  req: { context },
}) => {
  if (context.disableRevalidate) return doc
  if (doc._status === 'published' || previousDoc?._status === 'published') {
    revalidatePath('/blog')
    revalidatePath(`/blog/${doc.slug}`)
    if (previousDoc?.slug && previousDoc.slug !== doc.slug)
      revalidatePath(`/blog/${previousDoc.slug}`)
  }
  return doc
}

export const revalidatePostDelete: CollectionAfterDeleteHook<Post> = ({
  doc,
  req: { context },
}) => {
  if (context.disableRevalidate) return doc
  revalidatePath('/blog')
  if (doc?.slug) revalidatePath(`/blog/${doc.slug}`)
  return doc
}
