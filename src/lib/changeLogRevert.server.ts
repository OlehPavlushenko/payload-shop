// «Повернути як було» on a row of a product's «Історія змін» (components/admin/ChangeHistory → POST
// /api/change-log/:id/revert, collections/ChangeLog): puts the row's plain fields (price, old price, stock, SKU, name,
// SEO texts — the ones lib/changeLog.server stored with `path` and raw values) back on that product or variant.
// Stock goes back by the change only (current + was − now, lib/stock), so the sales made since are kept. Not for
// changes made by orders (cancelling the order returns those) or for a product with unpublished edits (an update
// would publish that draft silently — lib/products/quickEdit.server). A variant's price change moves the product's
// own price to its lowest published variant, as the variants table does. Every write is a normal payload.update with
// the request, so the hooks run (the page refreshes, a new «Історія змін» row names who rolled it back).
import type { PayloadRequest } from 'payload'

import type { ChangeRow } from '@/lib/changeLog.server'
import { formatUAH } from '@/lib/currency'
import { pendingDrafts } from '@/lib/products/adminList.server'
import { PENDING_MESSAGE } from '@/lib/products/quickEdit.server'
import { mergeStock } from '@/lib/stock'

type Result = { ok: true; message: string } | { ok: false; status: number; message: string }

/** The rows of a change-log entry that can be put back. */
export const revertible = (changes: unknown): ChangeRow[] =>
  (Array.isArray(changes) ? (changes as ChangeRow[]) : []).filter(
    (c) => typeof c?.path === 'string' && c.path !== '',
  )

/** Sets a dotted path («meta.title») in a plain data object. */
function put(data: Record<string, unknown>, path: string, value: unknown) {
  const keys = path.split('.')
  let o = data
  for (const k of keys.slice(0, -1)) o = (o[k] ??= {}) as Record<string, unknown>
  o[keys[keys.length - 1]] = value
}

export async function revertChange(req: PayloadRequest, logId: number): Promise<Result> {
  const { payload } = req
  const row = await payload.findByID({
    collection: 'change-log',
    id: logId,
    depth: 0,
    overrideAccess: true,
    disableErrors: true,
  })
  if (!row) return { ok: false, status: 404, message: 'Запис не знайдено' }
  if (row.source === 'order')
    return {
      ok: false,
      status: 409,
      message: 'Це зміна від замовлення — її повертає скасування чи повернення замовлення.',
    }
  const collection = row.collection
  if (collection !== 'products' && collection !== 'variants')
    return { ok: false, status: 409, message: 'Тут повернути не можна' }
  const items = revertible(row.changes)
  if (!items.length)
    return {
      ok: false,
      status: 409,
      message: 'Статус, фото, категорії й опис повертають у самому товарі.',
    }
  const productId = Number(row.product)
  if (productId && (await pendingDrafts(payload, [productId])).has(productId))
    return { ok: false, status: 409, message: PENDING_MESSAGE }

  const id = Number(row.docId)
  const current = (await payload.findByID({
    collection,
    id,
    depth: 0,
    overrideAccess: true,
    disableErrors: true,
  })) as Record<string, unknown> | null
  if (!current) return { ok: false, status: 404, message: 'Товару чи варіанта вже немає' }

  const data: Record<string, unknown> = {}
  const said: string[] = []
  for (const c of items) {
    if (c.path === 'inventory') {
      const was = Number(c.was) || 0
      const now = Number(c.now) || 0
      if (collection === 'products') {
        // keepSoldStock (lib/productHooks.server) turns «typed was over base now» into current + (was − now)
        data.inventory = was
        data.inventoryBase = now
      } else data.inventory = mergeStock(Number(current.inventory) || 0, was, now)
      const back = mergeStock(Number(current.inventory) || 0, was, now)
      said.push(`залишок ${back} шт.`)
      continue
    }
    put(data, c.path!, c.was ?? null)
    const label = c.label.toLowerCase()
    said.push(
      c.was == null
        ? `${label} — порожньо`
        : typeof c.was === 'number' && /ціна/i.test(c.label)
          ? `${label} ${formatUAH(c.was)}`
          : `${label} «${c.from}»`,
    )
  }

  await payload.update({ collection, id, data, depth: 0, overrideAccess: true, req })

  // A variant's price: the product shows its lowest published variant
  if (collection === 'variants' && 'priceInUAH' in data && productId) {
    const { docs } = await payload.find({
      collection: 'variants',
      where: { product: { equals: productId }, _status: { equals: 'published' } },
      limit: 500,
      depth: 0,
      overrideAccess: true,
      select: { priceInUAH: true },
    })
    const live = docs.map((v) => Number(v.priceInUAH)).filter((n) => n > 0)
    if (live.length)
      await payload.update({
        collection: 'products',
        id: productId,
        data: { priceInUAH: Math.min(...live) },
        depth: 0,
        overrideAccess: true,
        req,
      })
  }
  const text = said.join(', ')
  return { ok: true, message: `Повернуто — на сайті ${text}${text.endsWith('.') ? '' : '.'}` }
}
