// The order panel's reads (components/admin/OrderPanel), staff with the «orders» job:
//   GET /api/orders/:id/manage → { order, track, trackUrl, others, sender, fiscal, codByCarrier, subs, timeline }: the
//                                order, where its parcel is (Nova Poshta), the buyer's other orders (same phone), the
//                                sender's branch, subscriptions and «Хронологія» (lib/orders/timeline.server)
//   GET /api/orders/:id/label  → the ТТН label (PDF, 100×100 mm)
// The actions (POST …/manage) are in ./manage. Uses the Payload Local API and lib/checkout/novaposhta.server.
import type { Endpoint, PayloadRequest } from 'payload'

import { can } from '@/access/roles'
import { fail, routeId } from '@/lib/api.server'
import { checkboxConfigured } from '@/lib/checkbox.server'
import { labelPdf, readSender, trackParcels, trackUrl } from '@/lib/checkout/novaposhta.server'
import { orderSubs } from '@/lib/orders/orderSubs.server'
import { orderTimeline } from '@/lib/orders/timeline.server'

/** Cash on delivery fiscalised by the carrier (CheckoutSettings.fiscal.codByCarrier, on unless switched off). */
export const codByCarrierOf = async (payload: PayloadRequest['payload']) =>
  (await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })).fiscal
    ?.codByCarrier !== false

export async function load(req: PayloadRequest) {
  const id = routeId(req)
  if (!id) return null
  return req.payload
    .findByID({ collection: 'orders', id, depth: 0, overrideAccess: true })
    .catch(() => null)
}

export const manageGet: Endpoint = {
  path: '/:id/manage',
  method: 'get',
  handler: async (req) => {
    if (!can(req.user, 'orders')) return fail('Немає доступу до замовлень', 403)
    const order = await load(req)
    if (!order) return fail('Замовлення не знайдено', 404)
    const ttn = order.delivery?.waybill
    const [tracks, sender, others] = await Promise.all([
      ttn && order.delivery?.carrier === 'np'
        ? trackParcels([{ ttn, phone: order.contact?.phone }])
        : Promise.resolve({} as Record<string, never>),
      readSender(req.payload),
      order.contact?.phone
        ? req.payload.find({
            collection: 'orders',
            where: {
              and: [
                { 'contact.phone': { equals: order.contact.phone } },
                { id: { not_equals: order.id } },
              ],
            },
            sort: '-createdAt',
            limit: 5,
            depth: 0,
            overrideAccess: true,
            select: { orderNumber: true, amount: true, status: true, createdAt: true },
          })
        : Promise.resolve({ docs: [] }),
    ])
    const [codByCarrier, subs, timeline] = await Promise.all([
      codByCarrierOf(req.payload),
      orderSubs(req.payload, order),
      orderTimeline(req.payload, order),
    ])
    return Response.json({
      ok: true,
      order,
      track: ttn ? (tracks[ttn] ?? null) : null,
      trackUrl: ttn ? trackUrl(ttn) : null,
      others: others.docs,
      sender: {
        ready: !!(sender.cityRef && sender.pointRef),
        place: [sender.city, sender.point].filter(Boolean).join(', '),
        weight: sender.weight ?? 0.5,
      },
      fiscal: checkboxConfigured(),
      codByCarrier,
      subs,
      timeline,
    })
  },
}

export const label: Endpoint = {
  path: '/:id/label',
  method: 'get',
  handler: async (req) => {
    if (!can(req.user, 'orders')) return fail('Немає доступу до замовлень', 403)
    const order = await load(req)
    const ttn = order?.delivery?.waybill
    if (!ttn) return fail('У замовлення немає ТТН', 404)
    try {
      const pdf = await labelPdf(ttn)
      return new Response(new Uint8Array(pdf), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': `inline; filename="ttn-${ttn}.pdf"`,
        },
      })
    } catch (e) {
      return fail((e as Error).message, 502)
    }
  },
}
