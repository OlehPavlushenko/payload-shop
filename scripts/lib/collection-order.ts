// The product order of each imported category = its Shopify collection's order (the export lists a collection's
// products in its own sort: manual, best selling…). Sets Categories.productOrder («Найвідповідніші»); a manager can
// drag it in the admin afterwards. Re-runnable. Uses the Payload Local API.
import type { Payload, RequestContext } from 'payload'

type Collection = { handle: string; products?: string[] }

export async function applyCollectionOrder(
  payload: Payload,
  collections: Collection[],
  context: RequestContext,
) {
  const [{ docs: cats }, { docs: products }] = await Promise.all([
    payload.find({ collection: 'categories', pagination: false, depth: 0, select: { slug: true } }),
    payload.find({ collection: 'products', pagination: false, depth: 0, select: { slug: true } }),
  ])
  const productId = new Map(products.map((p) => [p.slug, p.id]))
  let done = 0
  for (const c of collections) {
    const cat = cats.find((x) => x.slug === c.handle)
    if (!cat || !c.products?.length) continue
    const order = c.products.map((h) => productId.get(h)).filter((id): id is number => !!id)
    if (!order.length) continue
    await payload.update({
      collection: 'categories',
      id: cat.id,
      data: { productOrder: order },
      context,
    })
    done++
  }
  return done
}
