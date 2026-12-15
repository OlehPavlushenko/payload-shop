// Globals through Next's cache: getCachedGlobal(slug, depth) caches the global under the tag global_<slug>
// (revalidated by the globals' hooks). Uses the Payload Local API and next/cache.
import type { Config } from '@/payload-types'

import configPromise from '@payload-config'
import { getPayload } from 'payload'
import { unstable_cache } from 'next/cache'

type Global = keyof Config['globals']

async function getGlobal<T extends Global>(slug: T, depth = 0) {
  const payload = await getPayload({ config: configPromise })

  const global = await payload.findGlobal({
    slug,
    overrideAccess: true,
    depth,
  })

  return global
}

/**
 * Returns a unstable_cache function mapped with the cache tag for the slug. The depth is part of the key: the
 * same global read at depth 0 (relations as ids) and 1 (as documents) are different results.
 */
export const getCachedGlobal = <T extends Global>(slug: T, depth = 0) =>
  unstable_cache(async () => getGlobal<T>(slug, depth), [slug, `depth-${depth}`], {
    tags: [`global_${slug}`],
  })
