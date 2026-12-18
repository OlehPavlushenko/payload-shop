// Many orders at once from the orders list's ticked rows (components/admin/OrdersList), staff with the «orders» job:
//   POST /api/orders/bulk         { ids, action: confirm | paid | waybill } → { ok, done, failed }
//   GET  /api/orders/labels/pdf?ids=… → their Nova Poshta labels in one PDF
// Uses the Payload Local API, lib/checkout/novaposhta.server, lib/emails.server.
import type { Endpoint } from 'payload'

import { can } from '@/access/roles'
import { fail } from '@/lib/api.server'

import { createWaybill, labelPdf, readSender } from '@/lib/checkout/novaposhta.server'
import { orderShipped } from '@/lib/emails.server'
import { cashDue, paidAction, waybillBlock } from '@/lib/checkout/stageRules'
import { staffSource } from '@/lib/orders/orderHistory.server'

// ── Many orders at once (the orders list's ticked rows) ──
const idsOf = (v: unknown) =>
  (Array.isArray(v) ? v : String(v ?? '').split(','))
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0)
    .slice(0, 50)

/** POST /api/orders/bulk { ids, action: confirm | paid | waybill } → { ok, done, failed: [{ number, message }] } */
const bulk: Endpoint = {
  path: '/bulk',
  method: 'post',
  handler: async (req) => {
    if (!can(req.user, 'orders')) return fail('Немає доступу до замовлень', 403)
    const b = ((await req.json?.().catch(() => ({}))) ?? {}) as Record<string, unknown>
    const ids = idsOf(b.ids)
    const failed: { number: number | null | undefined; message: string }[] = []
    let done = 0
    const sender = b.action === 'waybill' ? await readSender(req.payload) : null
    for (const id of ids) {
      const order = await req.payload
        .findByID({ collection: 'orders', id, depth: 0, overrideAccess: true })
        .catch(() => null)
      if (!order) continue
      try {
        if (b.action === 'confirm') {
          if (order.status !== 'processing') continue
          await req.payload.update({
            collection: 'orders',
            id,
            data: { status: 'confirmed' },
            overrideAccess: true,
            context: { changeSource: staffSource(req) },
          })
        } else if (b.action === 'paid') {
          // Same rule as the order panel: not for cancelled / refunded; a cash order's pending prepayment is recorded
          const a = paidAction(order)
          if (!a.kind) {
            if (order.paymentStatus !== 'paid')
              failed.push({ number: order.orderNumber, message: a.why })
            continue
          }
          const data =
            a.kind === 'prepaid'
              ? {
                  paymentStatus: 'cod' as const,
                  payment: { ...order.payment, prepaid: order.payment?.prepay },
                }
              : { paymentStatus: 'paid' as const }
          await req.payload.update({
            collection: 'orders',
            id,
            data,
            overrideAccess: true,
            context: { changeSource: staffSource(req) },
          })
        } else if (b.action === 'waybill') {
          if (order.delivery?.waybill || !['processing', 'confirmed'].includes(order.status ?? ''))
            continue
          if (order.delivery?.carrier !== 'np' || order.delivery?.method === 'courier') {
            failed.push({
              number: order.orderNumber,
              message: 'не Нова Пошта — впишіть номер ТТН у самому замовленні',
            })
            continue
          }
          const unpaid = waybillBlock(order)
          if (unpaid) {
            failed.push({ number: order.orderNumber, message: unpaid })
            continue
          }
          const w = await createWaybill(req.payload, order, {
            weight: sender?.weight ?? 0.5,
            seats: 1,
            cod: cashDue(order) > 0,
          })
          const shipped = await req.payload.update({
            collection: 'orders',
            id,
            overrideAccess: true,
            context: { changeSource: staffSource(req) },
            data: {
              delivery: { ...order.delivery, waybill: w.number, waybillRef: w.ref },
              status:
                order.status === 'processing' || order.status === 'confirmed'
                  ? 'shipped'
                  : order.status,
            },
          })
          void orderShipped(req.payload, shipped)
        } else return fail('Невідома дія')
        done++
      } catch (e) {
        failed.push({ number: order.orderNumber, message: (e as Error).message })
      }
    }
    return Response.json({ ok: true, done, failed })
  },
}

/** GET /api/orders/labels/pdf?ids=1,2,3 → the Nova Poshta labels of those orders in one PDF */
const labels: Endpoint = {
  path: '/labels/pdf',
  method: 'get',
  handler: async (req) => {
    if (!can(req.user, 'orders')) return fail('Немає доступу до замовлень', 403)
    const ids = idsOf(new URL(req.url ?? '', 'http://x').searchParams.get('ids'))
    const { docs } = await req.payload.find({
      collection: 'orders',
      where: { and: [{ id: { in: ids } }, { 'delivery.carrier': { equals: 'np' } }] },
      depth: 0,
      limit: 50,
      overrideAccess: true,
      select: { delivery: true },
    })
    const numbers = docs.map((o) => o.delivery?.waybill).filter((n): n is string => !!n)
    if (!numbers.length) return fail('У вибраних замовлень немає ТТН Нової Пошти', 404)
    try {
      const pdf = await labelPdf(numbers)
      return new Response(new Uint8Array(pdf), {
        headers: {
          'Content-Type': 'application/pdf',
          'Content-Disposition': 'inline; filename="ttn-labels.pdf"',
        },
      })
    } catch (e) {
      return fail((e as Error).message, 502)
    }
  },
}

export const bulkEndpoints: Endpoint[] = [bulk, labels]
