// Demo edge cases of variants on the shaker («Шейкер Biotech Wave»): one combination out of stock («Білий · 700 мл»,
// inventory 0) and one that doesn't exist («Пурпуровий · 700 мл», deleted), so the storefront shows a crossed-out
// option and an option that switches the size by itself. Re-runnable; used by scripts/seed-demo.ts. Payload Local API.
import type { Payload } from 'payload'

const SHAKER = 'sheiker-biotech-wave'

export async function seedVariantEdges(payload: Payload) {
  const ctx = { disableRevalidate: true }
  const { docs: products } = await payload.find({
    collection: 'products',
    where: { slug: { equals: SHAKER } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    draft: true,
  })
  const product = products[0]
  if (!product) return 'no shaker'
  const { docs: variants } = await payload.find({
    collection: 'variants',
    where: { product: { equals: product.id } },
    pagination: false,
    depth: 1,
    overrideAccess: true,
    draft: true,
  })
  const labels = (v: (typeof variants)[number]) =>
    (v.options ?? []).map((o) => (typeof o === 'object' ? o.label : '')).join(' · ')
  let out = 0
  let gone = 0
  for (const v of variants) {
    const l = labels(v)
    if (l === 'Білий · 700 мл' && (v.inventory ?? 0) !== 0) {
      await payload.update({
        collection: 'variants',
        id: v.id,
        data: { inventory: 0 },
        overrideAccess: true,
        context: ctx,
      })
      out++
    }
    if (l === 'Пурпуровий · 700 мл') {
      await payload.delete({ collection: 'variants', id: v.id, overrideAccess: true, context: ctx })
      gone++
    }
  }
  return `shaker: ${out} out of stock, ${gone} combination removed`
}
