// The order's manager panel (components/admin/OrderPanel), staff with the «orders» job:
//   GET  /api/orders/:id/manage   → { order, track, others, sender, trackUrl, timeline }: the order, where its parcel
//                                    is (Nova Poshta), the buyer's other orders (same phone), the sender's branch,
//                                    «Хронологія» (lib/orders/timeline.server); every save here names the staff member
//                                    for it (staffSource → the order's change-log rows)
//   POST /api/orders/:id/manage   { action, … } → { ok, order? , quote? , message? }:
//        stage { status }            new → confirmed → shipped → completed (or back); an unpaid prepaid order isn't
//                                    sent, «Отримане» follows «Відправлене» (lib/checkout/stageRules)
//        paid                        payment received (cash, transfer)
//        cancel { reason, comment? } cancelled; the goods go back to stock; the comment into the manager's note
//                                    (paid by card, or already partly refunded: refused — «Повернення коштів» first)
//        refundPlan { all? | lines }  the refund's sums computed here (lib/checkout/refund.server), nothing changes
//        refund { all? | lines, reason, restock, method?, comment? }  the refund: WayForPay or by hand, the return
//                                    receipt, certificate and bonus parts back, stock, the order's refunds log
//        note { note }               «Нотатка менеджера» saved from the panel
//        quote { weight, seats, cod }   Nova Poshta's price for the parcel
//        waybill { weight, seats, cod } the ТТН made at Nova Poshta → the order is «shipped»
//        deleteWaybill               the ТТН deleted at Nova Poshta (before it's handed in) → «confirmed»
//        setWaybill { number }       a number typed by hand (courier, other carriers)
//        setBranch { cityRef, city, pointRef, point }  a Nova Poshta branch from the directory (address typed by hand)
//        editPlan { items } / edit { items }  «Змінити товари»: the preview / the change (lib/checkout/editOrder.server)
//   GET  /api/orders/:id/label    → the ТТН label (PDF, 100×100 mm)
// Uses the Payload Local API, lib/checkout/novaposhta.server, refund.server, checkbox.server, stock.server, emails.server.
import { returnStock } from '@/lib/stock.server'
import type { Endpoint, PayloadRequest } from 'payload'

import { can } from '@/access/roles'
import { fail, routeId } from '@/lib/api.server'

import {
  createWaybill,
  deleteWaybill,
  forgetTrack,
  labelPdf,
  quote,
  readSender,
  trackParcels,
  trackUrl,
} from '@/lib/checkout/novaposhta.server'
import type { OrderLine } from '@/lib/checkout/placeOrder.server'
import type { Order } from '@/payload-types'
import { orderShipped } from '@/lib/emails.server'
import { checkboxConfigured, issueReceipt } from '@/lib/checkbox.server'
import { asLog, closes, readContact } from '@/lib/checkout/contactLog'
import { orderSubs } from '@/lib/orders/orderSubs.server'
import { executeRefund, planRefund } from '@/lib/checkout/refund.server'
import { applyEdit, planEdit } from '@/lib/checkout/editOrder.server'
import {
  cancelBlock,
  cashDue,
  paidAction,
  prepayToReturn,
  receiptBlock,
  stageBlock,
  waybillBlock,
} from '@/lib/checkout/stageRules'
import { formatUAH } from '@/lib/currency'
import { deliveryLine } from '@/lib/checkout/options'
import { staffSource } from '@/lib/orders/orderHistory.server'
import { orderTimeline } from '@/lib/orders/timeline.server'

/** Cash on delivery fiscalised by the carrier (CheckoutSettings.fiscal.codByCarrier, on unless switched off). */
const codByCarrierOf = async (payload: PayloadRequest['payload']) =>
  (await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })).fiscal
    ?.codByCarrier !== false

const WORK_STAGES: string[] = ['processing', 'confirmed', 'shipped', 'completed']

async function load(req: PayloadRequest) {
  const id = routeId(req)
  if (!id) return null
  return req.payload
    .findByID({ collection: 'orders', id, depth: 0, overrideAccess: true })
    .catch(() => null)
}

const parcelOf = (b: Record<string, unknown>, order: Order) => ({
  weight: Math.min(30, Math.max(0.1, Number(b.weight) || 0.5)),
  seats: Math.min(10, Math.max(1, Math.round(Number(b.seats) || 1))),
  cod: b.cod === undefined ? cashDue(order) > 0 : !!b.cod,
})

const manageGet: Endpoint = {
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

const managePost: Endpoint = {
  path: '/:id/manage',
  method: 'post',
  handler: async (req) => {
    if (!can(req.user, 'orders')) return fail('Немає доступу до замовлень', 403)
    const order = await load(req)
    if (!order) return fail('Замовлення не знайдено', 404)
    const b = ((await req.json?.().catch(() => ({}))) ?? {}) as Record<string, unknown>
    const update = (data: Partial<Order>) =>
      req.payload.update({
        collection: 'orders',
        id: order.id,
        data,
        overrideAccess: true,
        depth: 0,
        context: { changeSource: staffSource(req) },
      })

    try {
      switch (b.action) {
        case 'stage': {
          // Only the working stages (Нове → Підтверджене → Відправлене → Отримане); cancelling and refunds have their
          // own actions (stock, money), and a cancelled or refunded order doesn't come back by a stage click
          const status = String(b.status)
          if (!WORK_STAGES.includes(status)) return fail('Невідомий етап')
          const blocked = stageBlock(order, status)
          if (blocked) return fail(blocked, 409)
          return Response.json({
            ok: true,
            order: await update({ status: status as Order['status'] }),
          })
        }
        case 'receipt': {
          // Money received, and not the carrier's receipt (cash on delivery with «Контроль оплати»; the prepayment's
          // receipt isn't automated yet)
          const noReceipt = receiptBlock(order, await codByCarrierOf(req.payload))
          if (noReceipt) return fail(noReceipt, 409)
          const r = await issueReceipt(req.payload, order, staffSource(req))
          if (!r.ok) return fail(r.message, 502)
          return Response.json({
            ok: true,
            order: await req.payload.findByID({
              collection: 'orders',
              id: order.id,
              depth: 0,
              overrideAccess: true,
            }),
          })
        }
        case 'recoveryContact': {
          // A call's result from «Незавершені»: logged; «Домовились» / «Відмовився» close the row
          const c = readContact((b as { contact?: unknown }).contact)
          if (!c) return fail('Оберіть результат розмови', 400)
          const r = order.recovery ?? {}
          return Response.json({
            ok: true,
            order: await update({
              recovery: {
                ...r,
                log: [...asLog(r.log), c],
                callAgainAt: c.until ?? null,
                handled: closes(c.outcome) ? true : r.handled,
              },
            }),
          })
        }
        case 'recoveryHandled':
          return Response.json({
            ok: true,
            order: await update({
              recovery: { ...order.recovery, handled: b.reopen ? false : true },
            }),
          })
        case 'note':
          // «Нотатка менеджера» saved from the panel
          return Response.json({
            ok: true,
            order: await update({ managerNote: String(b.note ?? '').slice(0, 2000) }),
          })
        case 'paid': {
          // Money that came by hand (transfer, cash); for a cash order waiting for its prepayment — the prepayment
          // (the rest is still collected at the post office)
          const a = paidAction(order)
          if (!a.kind) return fail(a.why, 409)
          if (a.kind === 'prepaid')
            return Response.json({
              ok: true,
              order: await update({
                paymentStatus: 'cod',
                payment: { ...order.payment, prepaid: order.payment?.prepay },
              }),
            })
          return Response.json({ ok: true, order: await update({ paymentStatus: 'paid' }) })
        }
        case 'refundPlan': {
          const plan = planRefund(order, {
            all: !!b.all,
            lines: Array.isArray(b.lines) ? (b.lines as { index: number; quantity: number }[]) : [],
          })
          if ('error' in plan) return fail(plan.error)
          return Response.json({ ok: true, plan })
        }
        case 'refund': {
          const user = req.user as { email?: string; name?: string } | null
          const r = await executeRefund(req.payload, order, {
            all: !!b.all,
            lines: Array.isArray(b.lines) ? (b.lines as { index: number; quantity: number }[]) : [],
            reason: typeof b.reason === 'string' ? b.reason : undefined,
            restock: !!b.restock,
            method: typeof b.method === 'string' ? b.method : undefined,
            comment: typeof b.comment === 'string' ? b.comment : '',
            by: user?.name || user?.email || '',
          })
          if (!r.ok) return fail(r.message, 409)
          return Response.json({ ok: true, order: r.order, refund: r.refund })
        }
        case 'cancel': {
          // Money taken, partly refunded, received or on its way: refused with the way out (lib/checkout/stageRules)
          if ((order.refunds?.length ?? 0) > 0)
            return fail(
              'По замовленню вже є повернення — решту оформіть через «Повернення коштів».',
              409,
            )
          const blocked = cancelBlock(order, typeof b.reason === 'string' ? b.reason : undefined)
          if (blocked) return fail(blocked, 409)
          const reason = typeof b.reason === 'string' ? b.reason : 'other'
          // The manager's comment from the cancel window goes into the note
          const comment = typeof b.comment === 'string' ? b.comment.trim().slice(0, 500) : ''
          // A prepayment taken by card stays with the shop until a manager returns it: written into the note
          const prepaid = prepayToReturn(order)
          const managerNote =
            [
              order.managerNote,
              comment && `Скасовано: ${comment}`,
              prepaid > 0 &&
                `Передоплату ${formatUAH(prepaid)} треба повернути покупцю (кабінет WayForPay або переказ).`,
            ]
              .filter(Boolean)
              .join('\n') || order.managerNote
          // Cancelled first, then the stock: a second click (another tab) is refused above instead of returning it twice
          const cancelled = await update({
            status: 'cancelled',
            cancelReason: reason as Order['cancelReason'],
            managerNote,
          })
          // The goods back to stock
          await returnStock(
            req.payload,
            ((order.lines ?? []) as OrderLine[]).map((l) => ({
              collection: l.variant ? 'variants' : 'products',
              id: (l.variant ?? l.product) as number,
              qty: l.quantity,
            })),
            `Скасування №${order.orderNumber}`,
          )
          return Response.json({ ok: true, order: cancelled })
        }
        case 'quote':
          return Response.json({
            ok: true,
            quote: await quote(req.payload, order, parcelOf(b, order)),
          })
        case 'waybill': {
          if (order.delivery?.waybill) return fail('ТТН уже є')
          const unpaid = waybillBlock(order)
          if (unpaid) return fail(unpaid, 409)
          const w = await createWaybill(req.payload, order, parcelOf(b, order))
          const next = await update({
            delivery: { ...order.delivery, waybill: w.number, waybillRef: w.ref },
            status:
              order.status === 'processing' || order.status === 'confirmed'
                ? 'shipped'
                : order.status,
          })
          void orderShipped(req.payload, next)
          return Response.json({ ok: true, order: next, waybill: w })
        }
        case 'deleteWaybill': {
          if (order.status === 'completed')
            return fail('Замовлення вже отримане — ТТН не видаляється.', 409)
          const ref = order.delivery?.waybillRef
          if (ref) await deleteWaybill(ref)
          if (order.delivery?.waybill) forgetTrack(order.delivery.waybill)
          const next = await update({
            delivery: { ...order.delivery, waybill: '', waybillRef: '' },
            status: order.status === 'shipped' ? 'confirmed' : order.status,
          })
          return Response.json({ ok: true, order: next })
        }
        case 'editPlan': {
          // «Змінити товари»: the new lines and sums, nothing changes yet (lib/checkout/editOrder.server)
          const r = await planEdit(req.payload, order, b.items)
          return r.ok ? Response.json({ ok: true, plan: r.plan }) : fail(r.message, 409)
        }
        case 'edit': {
          const user = req.user as { email?: string; name?: string } | null
          const r = await applyEdit(
            req.payload,
            order.id,
            b.items,
            user?.name || user?.email || 'менеджер',
          )
          return r.ok
            ? Response.json({ ok: true, order: r.order, plan: r.plan })
            : fail(r.message, 409)
        }
        case 'setBranch': {
          // A Nova Poshta branch chosen from the directory in the panel (./BranchPicker), for an address typed by hand
          if (order.delivery?.waybill) return fail('ТТН уже є — спершу видаліть її.', 409)
          const ref = /^[0-9a-f-]{36}$/i
          const cityRef = String(b.cityRef ?? '')
          const pointRef = String(b.pointRef ?? '')
          if (!ref.test(cityRef) || !ref.test(pointRef))
            return fail('Оберіть місто й відділення зі списку')
          const city = String(b.city ?? '').slice(0, 120)
          const point = String(b.point ?? '').slice(0, 200)
          const method = (order.delivery?.method === 'postomat' ? 'postomat' : 'warehouse') as
            'postomat' | 'warehouse'
          return Response.json({
            ok: true,
            order: await update({
              delivery: {
                ...order.delivery,
                carrier: 'np',
                method,
                city,
                cityRef,
                point,
                pointRef,
                summary: deliveryLine({
                  carrier: 'np',
                  method,
                  city,
                  point,
                  zip: '',
                  street: '',
                  house: '',
                  apartment: '',
                }),
              },
            }),
          })
        }
        case 'setWaybill': {
          const number = String(b.number ?? '')
            .replace(/\s/g, '')
            .slice(0, 40)
          const unpaid = number ? waybillBlock(order) : null
          if (unpaid) return fail(unpaid, 409)
          const next = await update({
            delivery: { ...order.delivery, waybill: number, waybillRef: '' },
            status:
              number && (order.status === 'processing' || order.status === 'confirmed')
                ? 'shipped'
                : order.status,
          })
          if (number) void orderShipped(req.payload, next)
          return Response.json({ ok: true, order: next })
        }
        default:
          return fail('Невідома дія')
      }
    } catch (e) {
      return fail((e as Error).message || 'Помилка', 502)
    }
  },
}

const label: Endpoint = {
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

export const manageEndpoints: Endpoint[] = [manageGet, managePost, label]
