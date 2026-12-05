// Admin endpoints behind the order's manager panel (components/admin/OrderPanel), admins only:
//   GET  /api/orders/:id/manage   → { order, track, others, sender, trackUrl }: the order, where its parcel is
//                                    (Nova Poshta), the buyer's other orders (same phone), the sender's branch
//   POST /api/orders/:id/manage   { action, … } → { ok, order? , quote? , message? }:
//        stage { status }            new → confirmed → shipped → completed (or back)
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
//   GET  /api/orders/:id/label    → the ТТН label (PDF, 100×100 mm)
//   POST /api/orders/bulk         { ids, action: confirm | paid | waybill } for ticked rows of the orders list
//   GET  /api/orders/labels/pdf?ids=… → their labels in one PDF
//   GET  /api/orders/export.csv?tab=&q= → the list's tab and search for Excel (CSV)
// Uses the Payload Local API, lib/checkout/novaposhta.server and the plugin's orders.
import { discountRows } from '@/lib/discounts/orderLines'
import type { Endpoint, PayloadRequest } from 'payload'

import { can } from '@/access/roles'
import { fail, routeId } from '@/lib/api.server'
import { CHANNELS, type Channel } from '@/lib/attribution'
import { PAYMENTS, paymentLabel, stageLabel, type PaymentType } from '@/lib/checkout/options'

import { findTab, orderWhere } from './listQuery'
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
import { executeRefund, planRefund } from '@/lib/checkout/refund.server'

const WORK_STAGES: string[] = ['processing', 'confirmed', 'shipped', 'completed']


async function load(req: PayloadRequest) {
  const id = routeId(req)
  if (!id) return null
  return req.payload.findByID({ collection: 'orders', id, depth: 0, overrideAccess: true }).catch(() => null)
}

const parcelOf = (b: Record<string, unknown>, order: Order) => ({
  weight: Math.min(30, Math.max(0.1, Number(b.weight) || 0.5)),
  seats: Math.min(10, Math.max(1, Math.round(Number(b.seats) || 1))),
  cod: b.cod === undefined ? order.payment?.type === 'cod' : !!b.cod,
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
      ttn && order.delivery?.carrier === 'np' ? trackParcels([{ ttn, phone: order.contact?.phone }]) : Promise.resolve({} as Record<string, never>),
      readSender(req.payload),
      order.contact?.phone
        ? req.payload.find({
            collection: 'orders',
            where: { and: [{ 'contact.phone': { equals: order.contact.phone } }, { id: { not_equals: order.id } }] },
            sort: '-createdAt',
            limit: 5,
            depth: 0,
            overrideAccess: true,
            select: { orderNumber: true, amount: true, status: true, createdAt: true },
          })
        : Promise.resolve({ docs: [] }),
    ])
    return Response.json({
      ok: true,
      order,
      track: ttn ? (tracks[ttn] ?? null) : null,
      trackUrl: ttn ? trackUrl(ttn) : null,
      others: others.docs,
      sender: { ready: !!(sender.cityRef && sender.pointRef), place: [sender.city, sender.point].filter(Boolean).join(', '), weight: sender.weight ?? 0.5 },
      fiscal: checkboxConfigured(),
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
      req.payload.update({ collection: 'orders', id: order.id, data, overrideAccess: true, depth: 0 })

    try {
      switch (b.action) {
        case 'stage': {
          // Only the working stages (Нове → Підтверджене → Відправлене → Отримане); cancelling and refunds have their
          // own actions (stock, money), and a cancelled or refunded order doesn't come back by a stage click
          const status = String(b.status)
          if (!WORK_STAGES.includes(status)) return fail('Невідомий етап')
          if (order.status === 'cancelled' || order.status === 'refunded') return fail('Замовлення скасоване або повернене — етап не змінюється.', 409)
          return Response.json({ ok: true, order: await update({ status: status as Order['status'] }) })
        }
        case 'receipt': {
          const r = await issueReceipt(req.payload, order)
          if (!r.ok) return fail(r.message, 502)
          return Response.json({ ok: true, order: await req.payload.findByID({ collection: 'orders', id: order.id, depth: 0, overrideAccess: true }) })
        }
        case 'recoveryContact': {
          // A call's result from «Незавершені»: logged; «Домовились» / «Відмовився» close the row
          const c = readContact((b as { contact?: unknown }).contact)
          if (!c) return Response.json({ ok: false, message: 'Оберіть результат розмови' }, { status: 400 })
          const r = order.recovery ?? {}
          return Response.json({
            ok: true,
            order: await update({ recovery: { ...r, log: [...asLog(r.log), c], callAgainAt: c.until ?? null, handled: closes(c.outcome) ? true : r.handled } }),
          })
        }
        case 'recoveryHandled':
          return Response.json({ ok: true, order: await update({ recovery: { ...order.recovery, handled: b.reopen ? false : true } }) })
        case 'note':
          // «Нотатка менеджера» saved from the panel
          return Response.json({ ok: true, order: await update({ managerNote: String(b.note ?? '').slice(0, 2000) }) })
        case 'paid':
          return Response.json({ ok: true, order: await update({ paymentStatus: 'paid' }) })
        case 'refundPlan': {
          const plan = planRefund(order, { all: !!b.all, lines: Array.isArray(b.lines) ? (b.lines as { index: number; quantity: number }[]) : [] })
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
          if (order.status === 'cancelled') return fail('Замовлення вже скасоване')
          // Money taken by card, or partly refunded already: the refund keeps the record and the receipt straight
          if ((order.refunds?.length ?? 0) > 0) return fail('По замовленню вже є повернення — решту оформіть через «Повернення коштів».', 409)
          if (order.paymentStatus === 'paid' && order.payment?.type === 'card') {
            return fail('Замовлення оплачене карткою: спочатку оформіть «Повернення коштів».', 409)
          }
          // The goods back to stock
          for (const l of (order.lines ?? []) as OrderLine[]) {
            const collection = l.variant ? 'variants' : 'products'
            const id = l.variant ?? l.product
            const doc = await req.payload.findByID({ collection, id, depth: 0, overrideAccess: true }).catch(() => null)
            if (doc) {
              await req.payload.update({ collection, id, data: { inventory: (doc.inventory ?? 0) + l.quantity }, overrideAccess: true })
            }
          }
          const reason = typeof b.reason === 'string' ? b.reason : 'other'
          // The manager's comment from the cancel window goes into the note
          const comment = typeof b.comment === 'string' ? b.comment.trim().slice(0, 500) : ''
          const managerNote = comment ? [order.managerNote, `Скасовано: ${comment}`].filter(Boolean).join('\n') : order.managerNote
          return Response.json({ ok: true, order: await update({ status: 'cancelled', cancelReason: reason as Order['cancelReason'], managerNote }) })
        }
        case 'quote':
          return Response.json({ ok: true, quote: await quote(req.payload, order, parcelOf(b, order)) })
        case 'waybill': {
          if (order.delivery?.waybill) return fail('ТТН уже є')
          const w = await createWaybill(req.payload, order, parcelOf(b, order))
          const next = await update({
            delivery: { ...order.delivery, waybill: w.number, waybillRef: w.ref },
            status: order.status === 'processing' || order.status === 'confirmed' ? 'shipped' : order.status,
          })
          void orderShipped(req.payload, next)
          return Response.json({ ok: true, order: next, waybill: w })
        }
        case 'deleteWaybill': {
          const ref = order.delivery?.waybillRef
          if (ref) await deleteWaybill(ref)
          if (order.delivery?.waybill) forgetTrack(order.delivery.waybill)
          const next = await update({
            delivery: { ...order.delivery, waybill: '', waybillRef: '' },
            status: order.status === 'shipped' ? 'confirmed' : order.status,
          })
          return Response.json({ ok: true, order: next })
        }
        case 'setWaybill': {
          const number = String(b.number ?? '').replace(/\s/g, '').slice(0, 40)
          const next = await update({
            delivery: { ...order.delivery, waybill: number, waybillRef: '' },
            status: number && (order.status === 'processing' || order.status === 'confirmed') ? 'shipped' : order.status,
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
        headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="ttn-${ttn}.pdf"` },
      })
    } catch (e) {
      return fail((e as Error).message, 502)
    }
  },
}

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
      const order = await req.payload.findByID({ collection: 'orders', id, depth: 0, overrideAccess: true }).catch(() => null)
      if (!order) continue
      try {
        if (b.action === 'confirm') {
          if (order.status !== 'processing') continue
          await req.payload.update({ collection: 'orders', id, data: { status: 'confirmed' }, overrideAccess: true })
        } else if (b.action === 'paid') {
          if (order.paymentStatus === 'paid') continue
          await req.payload.update({ collection: 'orders', id, data: { paymentStatus: 'paid' }, overrideAccess: true })
        } else if (b.action === 'waybill') {
          if (order.delivery?.waybill || !['processing', 'confirmed'].includes(order.status ?? '')) continue
          if (order.delivery?.carrier !== 'np' || order.delivery?.method === 'courier') {
            failed.push({ number: order.orderNumber, message: 'не Нова Пошта — впишіть номер ТТН у самому замовленні' })
            continue
          }
          const w = await createWaybill(req.payload, order, { weight: sender?.weight ?? 0.5, seats: 1, cod: order.payment?.type === 'cod' })
          const shipped = await req.payload.update({
            collection: 'orders',
            id,
            overrideAccess: true,
            data: {
              delivery: { ...order.delivery, waybill: w.number, waybillRef: w.ref },
              status: order.status === 'processing' || order.status === 'confirmed' ? 'shipped' : order.status,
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
        headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline; filename="ttn-labels.pdf"' },
      })
    } catch (e) {
      return fail((e as Error).message, 502)
    }
  },
}

/**
 * GET /api/orders/export.csv?tab=&q= → the orders list's tab and search as a CSV for Excel: «;» between columns and
 * a UTF-8 BOM (so Ukrainian Excel opens it right), one row per order with the manager's columns.
 */
const exportCsv: Endpoint = {
  path: '/export.csv',
  method: 'get',
  handler: async (req) => {
    if (!can(req.user, 'orders')) return fail('Немає доступу до замовлень', 403)
    const sp = new URL(req.url ?? '', 'http://x').searchParams
    const { docs } = await req.payload.find({
      collection: 'orders',
      where: orderWhere(findTab(sp.get('tab')), (sp.get('q') ?? '').trim().slice(0, 80)),
      sort: '-createdAt',
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    const cell = (v: unknown) => {
      const s = String(v ?? '')
      return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
    }
    const money = (k?: number | null) => ((k ?? 0) / 100).toFixed(2).replace('.', ',')
    const head = ['№', 'Дата', 'Етап', 'Покупець', 'Телефон', 'Email', 'Місто', 'Доставка', 'ТТН', 'Оплата', 'Стан оплати', 'Товари', 'Сума товарів', 'Промокод', 'Знижки', 'Сума знижок', 'До сплати', 'Канал', 'Кампанія', 'Коментар']
    const rows = docs.map((o) => [
      o.orderNumber,
      new Date(o.createdAt).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv' }),
      stageLabel(o.status),
      o.contact?.fullName,
      o.contact?.phone,
      o.customerEmail,
      o.delivery?.city,
      o.delivery?.summary,
      o.delivery?.waybill,
      PAYMENTS[(o.payment?.type ?? 'cod') as PaymentType]?.label,
      paymentLabel(o.paymentStatus),
      ((o.lines ?? []) as OrderLine[]).map((l) => `${l.title}${l.options ? ` (${l.options})` : ''} × ${l.quantity}`).join(', '),
      money(o.totals?.subtotal),
      o.totals?.discountCode,
      discountRows(o.totals).map((r) => r.label).join(', '),
      money(discountRows(o.totals).reduce((s, r) => s + r.amount, 0)),
      money(o.amount),
      CHANNELS[(o.source?.channel ?? 'direct') as Channel],
      o.source?.utmCampaign,
      o.contact?.comment,
    ])
    const csv = '﻿' + [head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n')
    const date = new Date().toISOString().slice(0, 10)
    return new Response(csv, {
      headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="orders-${date}.csv"` },
    })
  },
}

export const orderEndpoints: Endpoint[] = [exportCsv, bulk, labels, manageGet, managePost, label]
