// A WayForPay answer applied to its order (server only; logic of bioharmony/api/routes/callback.js). Both answers
// for one payment — the buyer's browser coming back (/next/wayforpay) and WayForPay's server notification
// (/next/wayforpay/service) — check the signature and run one after the other: Approved → paymentStatus paid;
// Pending / InProcessing → stays pending; anything else → failed (the thank-you page then offers another try
// or cash on delivery). A paid order is never turned back by a late «declined». Each answer is added to the
// order's payment log. An answer whose merchant, currency or sum differ from the order is logged and ignored.
// orderReference = <order number>_<attempt>. Uses the Payload Local API and wayforpay.server.
import type { Payload } from 'payload'

import type { Order } from '@/payload-types'

import { formatUAH } from '@/lib/currency'
import { notify } from '@/lib/notify.server'
import { orderPlaced } from '@/lib/emails.server'
import { sendPurchase } from '@/lib/ads/server'
import { issueReceipt } from '@/lib/checkbox.server'

import { siteUrl } from './drafts.server'
import { thankYouPath } from './placeOrder.server'
import { answerSigned, PENDING, wfpCreds, type WfpAnswer } from './wayforpay.server'
import { smsOrderPlaced } from '@/lib/smsOrders.server'

export type Settled = { order: Order | null; status: 'ok' | 'pending' | 'fail' | 'invalid' | 'mismatch' }

const queues = new Map<string, Promise<unknown>>()

export function settle(payload: Payload, data: WfpAnswer): Promise<Settled> {
  const ref = String(data.orderReference ?? '')
  const run = (queues.get(ref) ?? Promise.resolve()).then(() => settleOnce(payload, data))
  const tail = run.catch(() => {})
  queues.set(ref, tail)
  void tail.then(() => {
    if (queues.get(ref) === tail) queues.delete(ref)
  })
  return run
}

async function findOrder(payload: Payload, ref: string) {
  const m = ref.match(/^(\d+)_\d+$/)
  if (!m) return null
  const { docs } = await payload.find({
    collection: 'orders',
    where: { orderNumber: { equals: Number(m[1]) } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return docs[0] ?? null
}

async function settleOnce(payload: Payload, data: WfpAnswer): Promise<Settled> {
  const ref = String(data.orderReference ?? '')
  const order = await findOrder(payload, ref)
  if (!answerSigned(data)) return { order, status: 'invalid' }
  if (!order) return { order: null, status: 'invalid' }

  // A cash-on-delivery order with a prepayment (lib/checkout/codGuard): the card pays the prepayment only; once it is
  // paid the order stays «При отриманні» for the rest (payment.prepaid), no fiscal receipt here (the carrier's one
  // covers the cash part; the prepayment's receipt is issued from the order panel)
  const prepayOrder = order.payment?.type === 'cod' && (order.payment?.prepay ?? 0) > 0
  const expected = prepayOrder ? (order.payment?.prepay ?? 0) : (order.amount ?? 0)
  // The answer must be about THIS order's money: our merchant, hryvnias, the order's sum (kopecks → hryvnias)
  const sameMoney =
    String(data.merchantAccount ?? '') === wfpCreds().login &&
    String(data.currency ?? '') === 'UAH' &&
    Math.round(Number(data.amount) * 100) === expected
  if (!sameMoney) {
    payload.logger.error(`wayforpay ${ref}: answer ${data.merchantAccount} ${data.amount} ${data.currency} ≠ order ${expected} UAH`)
    const note = `[${new Date().toISOString()}] ${ref}: ${String(data.transactionStatus ?? '')} — сума/валюта/мерчант не збігаються з замовленням (${data.amount} ${data.currency}), не враховано`
    const updated = await payload.update({
      collection: 'orders',
      id: order.id,
      overrideAccess: true,
      data: { payment: { ...order.payment, log: [order.payment?.log, note].filter(Boolean).join('\n').slice(-4000) } },
    })
    // Signed by WayForPay, so it is accepted (no endless retries) and the buyer sees the order, which stays as it was
    return { order: updated, status: 'mismatch' }
  }

  const tx = String(data.transactionStatus ?? '')
  const status = tx === 'Approved' ? 'ok' : PENDING.includes(tx) ? 'pending' : 'fail'
  const line = `[${new Date().toISOString()}] ${ref}: ${tx} ${data.reasonCode ?? ''} ${data.reason ?? ''}`.trim()
  const paid = prepayOrder ? !!order.payment?.prepaid : order.paymentStatus === 'paid'
  // Money already returned (or the order cancelled): an old signed answer sent again changes nothing
  if (order.paymentStatus === 'refunded' || order.paymentStatus === 'partiallyRefunded' || order.status === 'cancelled') {
    payload.logger.warn(`wayforpay ${ref}: ${tx} for order ${order.orderNumber} (${order.paymentStatus}, ${order.status}) ignored`)
    return { order, status: 'mismatch' }
  }
  // The same answer twice (browser + server) is logged once
  const log = order.payment?.log?.includes(line.slice(27)) ? order.payment.log : [order.payment?.log, line].filter(Boolean).join('\n')

  const done = paid || status === 'ok'
  const paymentStatus = done ? (prepayOrder ? 'cod' : 'paid') : status === 'pending' ? 'pending' : 'failed'
  const updated = await payload.update({
    collection: 'orders',
    id: order.id,
    overrideAccess: true,
    data: {
      paymentStatus,
      payment: prepayOrder
        ? { ...order.payment, reference: ref, log: log.slice(-4000), ...(done ? { prepaid: order.payment?.prepay } : {}) }
        : { ...order.payment, type: 'card', reference: ref, log: log.slice(-4000) },
    },
  })
  // Paid now (the first time): the buyer's confirmation email
  if (status === 'ok' && !paid) {
    void orderPlaced(payload, updated)
    smsOrderPlaced(payload, updated)
    // The sale to GA4 / Meta from the server (app «ads»)
    void sendPurchase(payload, updated)
    // The fiscal receipt for the card payment (Checkbox), if switched on
    if (!prepayOrder) void payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true }).then((s) => {
      // A gift certificate is a prepayment: its receipt is issued when it pays for goods (lib/checkbox.server)
      if (s.fiscal?.cardAuto !== false && !updated.gift?.recipientEmail) return issueReceipt(payload, updated)
    })
  }
  // The first decline of this order: the managers hear of it (they can call and offer cash on delivery)
  if (status === 'fail' && !paid && order.paymentStatus !== 'failed') {
    void notify(payload, 'cardDeclined', {
      title: `💳 ${prepayOrder ? 'Передоплата не пройшла' : 'Картка не пройшла'} — №${order.orderNumber}`,
      lines: [
        ['Покупець', order.contact?.fullName],
        ['Телефон', order.contact?.phone],
        ['Сума', formatUAH(expected)],
        ['Причина', String(data.reason ?? data.reasonCode ?? '')],
      ],
      buttons: [['Відкрити «Незавершені»', `${siteUrl()}/admin/recovery`]],
      copy: ['Посилання для клієнта (оплатити ще раз або при отриманні)', `${siteUrl()}${thankYouPath(order)}`],
    })
  }
  return { order: updated, status }
}
