// «Повернути як було» on a row of a product's «Історія змін» (components/admin/ChangeHistory/RevertButton → POST
// /api/change-log/:id/revert, collections/ChangeLog.endpoints): what to write comes from ./changeLogRevert planRevert
// (plain fields only, refused when changed again since, stock back by the change only). Not for changes made by
// orders (cancelling the order returns those) or a product with unpublished edits (an update would publish that draft
// silently — lib/products/quickEdit.server). A row with stock runs in the stock queue (lib/stock.server oneAtATime),
// so an order can't land between reading and writing. The rolled-back fields are marked on the row (`revertedAt`),
// so a second click can't move the stock again. A variant's price moves the product's own price to its lowest
// published variant, as the variants table does. Writes are payload.update with the request (hooks run: the page
// refreshes, a new «Історія змін» row names who rolled it back).
import type { PayloadRequest } from 'payload'

import { planRevert, type RevertItem } from '@/lib/changeLogRevert'
import { pendingDrafts } from '@/lib/products/adminList.server'
import { PENDING_MESSAGE } from '@/lib/products/quickEdit.server'
import { oneAtATime } from '@/lib/stock.server'

type Result = { ok: true; message: string } | { ok: false; status: number; message: string }

const messageOf = (e: unknown) => {
  const err = e as { message?: string; data?: { errors?: { message?: string }[] } }
  return err.data?.errors?.map((x) => x.message).join('; ') || err.message || 'Не вдалося повернути'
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
  const productId = Number(row.product)
  if (productId && (await pendingDrafts(payload, [productId])).has(productId))
    return { ok: false, status: 409, message: PENDING_MESSAGE }

  const changes = (Array.isArray(row.changes) ? row.changes : []) as RevertItem[]
  const id = Number(row.docId)
  const run = async (): Promise<Result> => {
    const current = (await payload.findByID({
      collection,
      id,
      depth: 0,
      overrideAccess: true,
      disableErrors: true,
    })) as Record<string, unknown> | null
    if (!current) return { ok: false, status: 404, message: 'Товару чи варіанта вже немає' }
    const plan = planRevert({ collection, changes, current })
    if (!plan.ok) return { ok: false, status: 409, message: plan.message }
    try {
      await payload.update({ collection, id, data: plan.data, depth: 0, overrideAccess: true, req })
    } catch (e) {
      return { ok: false, status: 400, message: messageOf(e) }
    }
    // Marked on the row: these fields can't be rolled back from it again
    const at = new Date().toISOString()
    await payload.update({
      collection: 'change-log',
      id: logId,
      data: {
        changes: changes.map((c) =>
          c.path && plan.paths.includes(c.path) ? { ...c, revertedAt: at } : c,
        ),
      },
      depth: 0,
      overrideAccess: true,
      req,
    })
    const text = plan.said.join(', ')
    return { ok: true, message: `Повернуто — на сайті ${text}${text.endsWith('.') ? '' : '.'}` }
  }
  const withStock = changes.some((c) => c.path === 'inventory' && !c.revertedAt)
  const out = withStock ? await oneAtATime(run) : await run()
  if (!out.ok) return out

  // A variant's price: the product shows its lowest published variant
  const priced = changes.some((c) => c.path === 'priceInUAH')
  if (collection === 'variants' && priced && productId) {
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
      await payload
        .update({
          collection: 'products',
          id: productId,
          data: { priceInUAH: Math.min(...live) },
          depth: 0,
          overrideAccess: true,
          req,
        })
        .catch((e) => payload.logger.warn({ err: e, product: productId }, 'revert: product price'))
  }
  return out
}
