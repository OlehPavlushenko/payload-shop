// POST /next/checkout/retry { order, t, action }: the thank-you page's way out after a declined card.
//   action 'card' → { ok, payment } — a new WayForPay attempt for the same order
//   action 'cod'  → { ok } — the order switches to cash on delivery (if the shop takes it; not for gift certificates)
// Cash on delivery follows the shop's guardrails (lib/checkout/codGuard): refused above the limit / after refusals,
// and with a prepayment the answer carries { payment } for it (the order becomes cash with prepay). A cash order
// waiting for its prepayment retries the prepayment with 'card'.
// The order is found by its number and secret token (lib/checkout/placeOrder.server); a paid order is left alone.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { originOf } from '@/lib/checkout/origin'
import { sameOrigin } from '@/lib/http.server'
import { codCheck } from '@/lib/checkout/codGuard.server'
import { awaitsPrepay, cardPayment, orderByToken } from '@/lib/checkout/placeOrder.server'

export async function POST(req: NextRequest): Promise<Response> {
  const origin = originOf(req)
  if (!sameOrigin(req)) return Response.json({ ok: false }, { status: 403 })
  const body = (await req.json().catch(() => ({}))) as {
    order?: unknown
    t?: unknown
    action?: unknown
  }

  const payload = await getPayload({ config: configPromise })
  const order = await orderByToken(payload, body.order, body.t)
  if (!order)
    return Response.json({ ok: false, message: 'Замовлення не знайдено' }, { status: 404 })
  if (order.paymentStatus === 'paid')
    return Response.json({ ok: false, message: 'Замовлення вже оплачено' }, { status: 409 })
  if (order.status === 'cancelled')
    return Response.json({ ok: false, message: 'Замовлення скасовано' }, { status: 409 })

  if (body.action === 'cod') {
    // Only where the shop takes cash on delivery, and never for a gift certificate (paid by card only)
    const settings = await payload.findGlobal({
      slug: 'checkout-settings',
      depth: 0,
      overrideAccess: true,
    })
    if (!(settings.payments ?? []).includes('cod') || order.gift?.recipientEmail) {
      return Response.json(
        { ok: false, message: 'Оплата при отриманні для цього замовлення недоступна' },
        { status: 409 },
      )
    }
    if (awaitsPrepay(order))
      return Response.json(
        { ok: false, message: 'Для цього замовлення потрібна передоплата карткою' },
        { status: 409 },
      )
    const cod = await codCheck(payload, settings, order.contact?.phone ?? '', order.amount ?? 0)
    if (!cod.allowed) return Response.json({ ok: false, message: cod.reason }, { status: 409 })
    const updated = await payload.update({
      collection: 'orders',
      id: order.id,
      overrideAccess: true,
      // A declined card turned into cash on delivery: the shop kept the order («Повернуто магазином»)
      data: {
        paymentStatus: cod.prepay ? 'pending' : 'cod',
        payment: {
          ...order.payment,
          type: 'cod',
          prepay: cod.prepay || null,
          prepaid: null,
          risk: cod.risk.join(' · ') || null,
        },
        recovery: {
          ...order.recovery,
          recovered: order.paymentStatus === 'failed' ? 'cod' : order.recovery?.recovered,
          handled: true,
        },
      },
    })
    return Response.json(
      cod.prepay ? { ok: true, payment: cardPayment(updated, origin) } : { ok: true },
    )
  }
  if (body.action === 'card') {
    if (awaitsPrepay(order)) return Response.json({ ok: true, payment: cardPayment(order, origin) })
    if (order.payment?.type !== 'card') {
      await payload.update({
        collection: 'orders',
        id: order.id,
        overrideAccess: true,
        data: { paymentStatus: 'pending', payment: { ...order.payment, type: 'card' } },
      })
    }
    return Response.json({ ok: true, payment: cardPayment(order, origin) })
  }
  return Response.json({ ok: false }, { status: 400 })
}
