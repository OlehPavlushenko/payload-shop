// The products list's quick changes (components/admin/ProductsList), staff with the «content» job (access/roles —
// who edits products):
//   POST /api/products/bulk       { ids, action: price | publish | draft, percent? } → { ok, done, failed: [{ title, message }] }
//   POST /api/products/:id/quick  { price?, compareAt?, stock?, stockBase? } → { ok, price, compareAt, stock } — a simple product's row
//        (price in kopecks; stockBase = the stock the row showed); 409 for variants or a draft saved over the product
// The work is in lib/products/quickEdit.server (normal saves: hooks, history, the product page dropped). The fixed
// path goes first so it wins over «/:id/…». Uses lib/api.server and lib/products/quickPrice.
import type { Endpoint } from 'payload'

import { can } from '@/access/roles'
import { fail, ids as idsOf, int, jsonBody, routeId } from '@/lib/api.server'
import { bulkPrice, bulkStatus, quickEdit } from '@/lib/products/quickEdit.server'
import { MAX_PRICE, parsePercent } from '@/lib/products/quickPrice'

const deny = () => fail('Немає доступу до товарів', 403)

/** A whole number in [min, max], or null. */
const bulk: Endpoint = {
  path: '/bulk',
  method: 'post',
  handler: async (req) => {
    if (!can(req.user, 'content')) return deny()
    const body = await jsonBody(req)
    const ids = idsOf(body.ids)
    if (!ids.length) return fail('Позначте товари')
    if (body.action === 'price') {
      const percent = parsePercent(body.percent)
      if (percent == null) return fail('Вкажіть відсоток від −90 до +300, наприклад 10 або −5')
      return Response.json({ ok: true, ...(await bulkPrice(req, ids, percent)) })
    }
    if (body.action === 'publish' || body.action === 'draft')
      return Response.json({
        ok: true,
        ...(await bulkStatus(req, ids, body.action === 'publish' ? 'published' : 'draft')),
      })
    return fail('Невідома дія')
  },
}

const quick: Endpoint = {
  path: '/:id/quick',
  method: 'post',
  handler: async (req) => {
    if (!can(req.user, 'content')) return deny()
    const id = routeId(req)
    if (!id) return fail('Товар не знайдено', 404)
    const body = await jsonBody(req)
    const price = body.price === undefined ? undefined : int(body.price, 1, MAX_PRICE)
    const stock = body.stock === undefined ? undefined : int(body.stock, 0, 99_999)
    // old price: 0 / null clears it
    const compareAt =
      body.compareAt === undefined
        ? undefined
        : body.compareAt === null || body.compareAt === 0
          ? null
          : int(body.compareAt, 1, MAX_PRICE)
    if (compareAt === null && body.compareAt !== null && body.compareAt !== 0)
      return fail('Стара ціна — число більше 0 ₴')
    if (price === null) return fail('Вкажіть ціну більше 0 ₴')
    if (stock === null) return fail('Залишок — ціле число від 0')
    const r = await quickEdit(req, id, {
      price,
      compareAt,
      stock,
      stockBase: int(body.stockBase, 0, 1_000_000),
    }).catch((e: unknown) => {
      req.payload.logger.error({ err: e, product: id }, 'quick product edit failed')
      return { ok: false as const, status: 500, message: 'Не вдалося зберегти — спробуйте ще раз' }
    })
    if (!r.ok) return fail(r.message, r.status)
    return Response.json({ ok: true, price: r.price, compareAt: r.compareAt, stock: r.stock })
  },
}

export const productEndpoints: Endpoint[] = [bulk, quick]
