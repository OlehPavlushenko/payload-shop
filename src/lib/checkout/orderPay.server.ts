// Paying for an order and finding it again: the order by its number and secret token (thank-you page, payment
// routes), the thank-you link, a cash order's prepayment (awaitsPrepay / cardDue) and the WayForPay form for an
// order (cardPayment). Uses the Payload Local API, lib/checkout/wayforpay.server, lib/phone.
import type { Payload } from 'payload'

import type { Order } from '@/payload-types'
import { digits } from '@/lib/phone'
import type { OrderLine } from './orderLines'
import { paymentFields, WAYFORPAY_URL } from './wayforpay.server'

/** An order by its number and the secret token from its link, or null. */
export async function orderByToken(
  payload: Payload,
  number: unknown,
  token: unknown,
): Promise<Order | null> {
  const n = Number(number)
  const t = String(token ?? '')
  if (!Number.isInteger(n) || !/^[0-9a-f-]{36}$/.test(t)) return null
  const { docs } = await payload.find({
    collection: 'orders',
    where: { and: [{ orderNumber: { equals: n } }, { accessToken: { equals: t } }] },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  return docs[0] ?? null
}

export const thankYouPath = (o: Pick<Order, 'orderNumber' | 'accessToken'>) =>
  `/checkout/thank-you?order=${o.orderNumber}&t=${o.accessToken}`

/** A cash-on-delivery order still waiting for its prepayment by card (lib/checkout/codGuard). */
export const awaitsPrepay = (o: Pick<Order, 'payment' | 'status'>) =>
  o.payment?.type === 'cod' &&
  (o.payment?.prepay ?? 0) > 0 &&
  !o.payment?.prepaid &&
  o.status !== 'cancelled'

/** What the card pays now, kopecks: the prepayment of a cash-on-delivery order, else the whole sum. */
export const cardDue = (o: Pick<Order, 'payment' | 'status' | 'amount'>) =>
  awaitsPrepay(o) ? (o.payment?.prepay ?? 0) : (o.amount ?? 0)

/** The WayForPay form for an order (amounts in hryvnias). A new reference per attempt: WayForPay refuses one it has seen.
 * A cash-on-delivery order with a prepayment pays only that, as one line «Передоплата за замовлення №…». */
export function cardPayment(order: Order, origin: string) {
  const prepay = awaitsPrepay(order)
  const lines = prepay ? [] : ((order.lines ?? []) as OrderLine[])
  const total = cardDue(order) / 100
  // Each line at its price after discounts (the stored split) when that adds up to the sum in whole kopecks per
  // unit; with bonuses or a certificate, or kopecks that don't divide, one line for the whole order
  const each = lines.map(
    (l) => (typeof l.total === 'number' ? l.total : l.price * l.quantity) / l.quantity,
  )
  const exact =
    each.every((x) => Number.isInteger(x)) &&
    lines.reduce((s, l, i) => s + each[i] * l.quantity, 0) === (order.amount ?? 0)
  const products = prepay
    ? [{ name: `Передоплата за замовлення №${order.orderNumber}`, price: total, count: 1 }]
    : !exact
      ? [{ name: `Замовлення №${order.orderNumber}`, price: total, count: 1 }]
      : lines.map((l, i) => ({
          name: (l.options ? `${l.title} (${l.options})` : l.title).slice(0, 120),
          price: each[i] / 100,
          count: l.quantity,
        }))
  const [firstName, ...rest] = (order.contact?.fullName ?? '').split(' ')
  return {
    action: WAYFORPAY_URL,
    fields: paymentFields({
      orderReference: `${order.orderNumber}_${Date.now().toString().slice(-7)}`,
      amount: total,
      products,
      customer: {
        firstName: firstName ?? '',
        lastName: rest.join(' '),
        email: order.customerEmail ?? '',
        phone: digits(order.contact?.phone ?? ''),
      },
      returnUrl: `${origin}/next/wayforpay`,
      serviceUrl: `${origin}/next/wayforpay/service`,
      domain: new URL(origin).hostname,
    }),
  }
}
