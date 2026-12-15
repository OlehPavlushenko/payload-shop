// Scale test helper: times the parts of the /shop filter scope (lib/catalog/scope.server) on a scale database.
// Run: DATABASE_URL=file:./data/scale/shop.db payload run scripts/scale/profile.ts. Uses the Payload Local API.
import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { scopeFromSql } from '@/lib/catalog/scope.server'
import { toFacetCounts } from '@/lib/filters'
import { variantFacets } from '@/lib/variantFacets.server'

const payload = await getPayload({ config: configPromise })
const time = async <T>(label: string, f: () => Promise<T> | T) => {
  const t = performance.now()
  const r = await f()
  console.log(label.padEnd(30), Math.round(performance.now() - t), 'ms')
  return r
}
for (let i = 0; i < 2; i++) {
  const docs = (await time('scopeFromSql all', () => scopeFromSql(payload, undefined)))!
  await time('variantFacets', () =>
    variantFacets(
      payload,
      docs.filter((p) => p.enableVariants).map((p) => p.id),
    ),
  )
  void toFacetCounts
}
process.exit(0)
