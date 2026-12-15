// afterChange hook for globals read through getCachedGlobal (tag `global_<slug>`): drops the cached copy
// so a menu edited in the admin shows on the next page load. Skipped when context.disableRevalidate is set
// (scripts outside Next; they call /next/revalidate instead). Also every cached product page
// (lib/productPages.server). Uses next/cache revalidateTag.
import type { GlobalAfterChangeHook } from 'payload'
import { revalidateTag } from '@/lib/revalidate'

import { refreshProductPages } from '@/lib/productPages.server'

export const revalidateGlobal: GlobalAfterChangeHook = ({
  doc,
  global,
  req: { context, payload },
}) => {
  if (!context.disableRevalidate) {
    payload.logger.info(`Revalidating global: ${global.slug}`)
    revalidateTag(`global_${global.slug}`, { expire: 0 })
    // Settings show on the cached product pages too (volume tiers, sets, bonuses, social proof…)
    refreshProductPages()
  }
  return doc
}
