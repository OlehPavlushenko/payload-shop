// Quick changes from the products list (components/admin/ProductsList through collections/Products/endpoints):
// - quickEdit: one simple product's price, old (crossed-out) price and / or stock typed in its row (an old price
//   must be above the price; empty clears it);
// - bulkPrice: «Змінити ціну на ±%» for ticked products (simple ones and every variant; the product's own price then
//   follows its lowest published variant, like the variants table does), whole hryvnias (lib/products/quickPrice);
// - bulkStatus: «Опублікувати» / «В чернетки» for ticked products, the way the form's buttons do it.
// Every write is a normal payload.update with the request (its user for «Історія», readyToPublish's check), so the
// collection's hooks run: the product page drops (refreshProductPages via refreshOwnPage / refreshProductOf), the
// Telegram «подешевшало» watchers and Google Merchant sync follow. A product with a draft saved over its published
// version is skipped: an update would publish that draft silently. Stock typed in a row is a change to what the row
// showed (keepSoldStock + inventoryBase), so an order placed meanwhile is not undone. Uses the Payload Local API.
import type { PayloadRequest } from 'payload'

import { pendingDrafts } from '@/lib/products/adminList.server'
import { changeByPercent, oldPriceError } from '@/lib/products/quickPrice'

export const PENDING_MESSAGE =
  'Є неопубліковані зміни — відкрийте товар і опублікуйте або скасуйте їх'

type Result<T> = ({ ok: true } & T) | { ok: false; status: number; message: string }

/** One simple product: price / old price (kopecks; old price null = none) and / or stock; `stockBase` = the stock
 * the row showed. */
export async function quickEdit(
  req: PayloadRequest,
  id: number,
  input: {
    price?: number | null
    compareAt?: number | null
    stock?: number | null
    stockBase?: number | null
  },
): Promise<Result<{ price: number; compareAt: number | null; stock: number }>> {
  const { payload } = req
  const product = await payload.findByID({
    collection: 'products',
    id,
    depth: 0,
    overrideAccess: true,
    disableErrors: true,
    select: { enableVariants: true, priceInUAH: true },
  })
  if (!product) return { ok: false, status: 404, message: 'Товар не знайдено' }
  if (product.enableVariants)
    return {
      ok: false,
      status: 409,
      message: 'У товару є варіанти — ціну й залишок змінюйте в самому товарі',
    }
  if ((await pendingDrafts(payload, [id])).has(id))
    return { ok: false, status: 409, message: PENDING_MESSAGE }
  const data: Record<string, unknown> = {}
  if (typeof input.price === 'number') data.priceInUAH = input.price
  if (input.compareAt !== undefined) {
    const price = typeof input.price === 'number' ? input.price : (product.priceInUAH ?? 0)
    const wrong = oldPriceError(input.compareAt, price)
    if (wrong) return { ok: false, status: 400, message: wrong }
    data.compareAtPriceInUAH = input.compareAt
  }
  if (typeof input.stock === 'number') {
    data.inventory = input.stock
    data.inventoryBase = input.stockBase ?? null
  }
  if (!Object.keys(data).length) return { ok: false, status: 400, message: 'Нічого змінювати' }
  const saved = await payload.update({
    collection: 'products',
    id,
    data,
    depth: 0,
    overrideAccess: true,
    req,
  })
  return {
    ok: true,
    price: saved.priceInUAH ?? 0,
    compareAt: saved.compareAtPriceInUAH ?? null,
    stock: saved.inventory ?? 0,
  }
}

type Outcome = { done: number; failed: { title: string; message: string }[] }

const titles = async (req: PayloadRequest, ids: number[]) => {
  const { docs } = await req.payload.find({
    collection: 'products',
    where: { id: { in: ids } },
    limit: ids.length,
    depth: 0,
    overrideAccess: true,
    select: { title: true, priceInUAH: true, enableVariants: true },
  })
  return docs
}

const messageOf = (e: unknown) => {
  const err = e as { message?: string; data?: { errors?: { message?: string }[] } }
  return err.data?.errors?.map((x) => x.message).join('; ') || err.message || 'не вдалося'
}

/** «Змінити ціну на ±percent» for these products (whole hryvnias; variants each, the product = lowest variant). */
export async function bulkPrice(
  req: PayloadRequest,
  ids: number[],
  percent: number,
): Promise<Outcome> {
  const { payload } = req
  const out: Outcome = { done: 0, failed: [] }
  if (!ids.length) return out
  const [docs, pending] = await Promise.all([titles(req, ids), pendingDrafts(payload, ids)])
  for (const p of docs) {
    if (pending.has(p.id)) {
      out.failed.push({ title: p.title, message: PENDING_MESSAGE })
      continue
    }
    try {
      if (p.enableVariants) {
        const { docs: variants } = await payload.find({
          collection: 'variants',
          where: { product: { equals: p.id } },
          limit: 500,
          depth: 0,
          overrideAccess: true,
          select: { priceInUAH: true, _status: true },
        })
        const live: number[] = []
        for (const v of variants) {
          if (!(Number(v.priceInUAH) > 0)) continue
          const next = changeByPercent(v.priceInUAH ?? 0, percent)
          await payload.update({
            collection: 'variants',
            id: v.id,
            data: { priceInUAH: next },
            depth: 0,
            overrideAccess: true,
            req,
          })
          if (v._status === 'published') live.push(next)
        }
        if (live.length)
          await payload.update({
            collection: 'products',
            id: p.id,
            data: { priceInUAH: Math.min(...live) },
            depth: 0,
            overrideAccess: true,
            req,
          })
      } else {
        if (!(Number(p.priceInUAH) > 0)) {
          out.failed.push({ title: p.title, message: 'ціни ще немає — впишіть її в товарі' })
          continue
        }
        await payload.update({
          collection: 'products',
          id: p.id,
          data: { priceInUAH: changeByPercent(p.priceInUAH ?? 0, percent) },
          depth: 0,
          overrideAccess: true,
          req,
        })
      }
      out.done++
    } catch (e) {
      payload.logger.warn({ err: e, product: p.id }, 'bulk price change failed')
      out.failed.push({ title: p.title, message: messageOf(e) })
    }
  }
  return out
}

/** «Опублікувати» / «В чернетки» for these products, like the form's buttons (publishing checks price, photo, category). */
export async function bulkStatus(
  req: PayloadRequest,
  ids: number[],
  status: 'published' | 'draft',
): Promise<Outcome> {
  const out: Outcome = { done: 0, failed: [] }
  if (!ids.length) return out
  for (const p of await titles(req, ids)) {
    try {
      await req.payload.update({
        collection: 'products',
        id: p.id,
        data: { _status: status },
        depth: 0,
        overrideAccess: true,
        req,
      })
      out.done++
    } catch (e) {
      out.failed.push({ title: p.title, message: messageOf(e) })
    }
  }
  return out
}
