// POST /next/checkout: the checkout page's order. Body { form, items: [{ product, variant, quantity }], code,
// key, company }. Same-origin only; «company» is a honeypot people never see (filled → refused). One «key» per
// order: a repeat (double click, retry after a timeout) gets the first answer back instead of a second order
// (kept 30 minutes in memory). Answers:
//   card       → { ok, payment: { action, fields } } — the page posts them to WayForPay
//   cod / bank → { ok, redirect } — the thank-you page (number + secret token)
//   error      → { ok: false, message, errors? } with 400 / 409 / 5xx
// App «ads»: the browser's cookie choice and ids go on the order, the sale to GA4 / Meta / TikTok from the server
// (lib/ads/server).
// App «abTests»: the A/B tests the buyer saw (cookie bh-abx) go on the order (orders.ab).
// Subscribed lines (body.subscribe + subscribeConsent) start subscriptions (lib/subscriptionStart.server).
// Closes the page's unfinished checkout (draftKey, lib/checkout/drafts.server) and tells the managers (newOrder).
// Nothing left to pay (bonuses / a gift certificate covered it) → straight to the thank-you page.
// Limits (in memory, per server process): 30 attempts per IP in 10 minutes (wrong promo / certificate codes included),
// 10 placed orders per IP an hour, 5 per phone a day — so a script can't flood the shop with orders, SMS and letters.
// Uses lib/checkout/placeOrder.server and the Payload Local API (the signed-in user becomes the order's customer).
import { fail } from '@/lib/api.server'
import configPromise from '@payload-config'
import { headers as getHeaders } from 'next/headers'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { originOf } from '@/lib/checkout/origin'
import { ipOf, rateAllowed, rateHit, rateLimit, sameOrigin } from '@/lib/http.server'
import { awaitsPrepay, cardPayment, thankYouPath } from '@/lib/checkout/orderPay.server'
import { placeOrder } from '@/lib/checkout/placeOrder.server'
import { markOrdered, siteUrl } from '@/lib/checkout/drafts.server'
import { formatUAH } from '@/lib/currency'
import { notify } from '@/lib/notify.server'
import { managerNewOrder, orderPlaced } from '@/lib/emails.server'
import { smsOrderPlaced } from '@/lib/smsOrders.server'
import { adContextOf, sendPurchase } from '@/lib/ads/server'
import { exposedOf } from '@/lib/ab.server'
import { featureOn } from '@/lib/features'
import { logError } from '@/lib/log.server'

type Answer = { status: number; body: Record<string, unknown> }
const answers = new Map<string, { at: number; promise: Promise<Answer> }>()

function remember(key: string | null, make: () => Promise<Answer>) {
  const now = Date.now()
  for (const [k, v] of answers) if (now - v.at > 30 * 60_000) answers.delete(k)
  if (!key) return make()
  if (!answers.has(key)) {
    const promise = make()
    answers.set(key, { at: now, promise })
    // A failure isn't kept: the buyer may fix the form and send the same order again
    promise.then(
      (a) => a.status >= 400 && answers.delete(key),
      () => answers.delete(key),
    )
  }
  return answers.get(key)!.promise
}

export async function POST(req: NextRequest): Promise<Response> {
  const origin = originOf(req)
  if (!sameOrigin(req)) return fail('Доступ заборонено', 403)

  // The order fields placeOrder reads, plus the honeypot, the request key and the unfinished checkout's key
  type Body = Parameters<typeof placeOrder>[1] & {
    company?: unknown
    key?: unknown
    draftKey?: unknown
  }
  const body = (await req.json().catch(() => null)) as Body | null
  if (!body) return fail('Порожній запит', 400)
  if (body.company) return fail('Перевірте дані форми', 400)
  const key = typeof body.key === 'string' && /^[\w-]{8,64}$/.test(body.key) ? body.key : null
  const ip = ipOf(req)
  const phone = String((body.form as { phone?: unknown } | undefined)?.phone ?? '')
    .replace(/\D/g, '')
    .slice(-9)
  const tooMany = {
    ok: false,
    message: 'Забагато спроб оформити замовлення. Зачекайте трохи або напишіть нам.',
  }
  if (!rateLimit(`checkout:${ip}`, 30, 600_000)) return Response.json(tooMany, { status: 429 })
  if (
    !rateAllowed(`order:${ip}`, 10, 3600_000) ||
    (phone && !rateAllowed(`order-phone:${phone}`, 5, 86400_000))
  ) {
    return Response.json(tooMany, { status: 429 })
  }

  const { status, body: answer } = await remember(key, async () => {
    try {
      const payload = await getPayload({ config: configPromise })
      const { user } = await payload.auth({ headers: await getHeaders() })
      const r = await placeOrder(payload, body, user?.collection === 'users' ? user.id : null)
      if (!r.ok)
        return { status: r.status, body: { ok: false, message: r.message, errors: r.errors } }
      let { order } = r
      // «Підписка»: the subscribed lines become subscriptions (lib/subscriptionStart.server)
      if (r.subscribed?.length && featureOn('subscriptions')) {
        const { startSubscriptions } = await import('@/lib/subscriptionStart.server')
        const { cleanForm } = await import('@/lib/checkout/orderCreate.server')
        await startSubscriptions(payload, order, r.subscribed, cleanForm(body.form), ip)
        order = await payload.findByID({
          collection: 'orders',
          id: order.id,
          depth: 0,
          overrideAccess: true,
        })
      }
      rateHit(`order:${ip}`, 3600_000)
      if (phone) rateHit(`order-phone:${phone}`, 86400_000)
      // App «ads»: keep the browser's cookie choice and ids for the server-side purchase (lib/ads/server)
      if (featureOn('ads')) {
        const last = (
          body.attribution as
            { last?: { fbclid?: unknown; gclid?: unknown; ttclid?: unknown } } | undefined
        )?.last
        const ads = adContextOf(req.headers, {
          fbclid: last?.fbclid,
          gclid: last?.gclid,
          ttclid: last?.ttclid,
          page: req.headers.get('referer') ?? undefined,
        })
        order = await payload
          .update({
            collection: 'orders',
            id: order.id,
            overrideAccess: true,
            data: { ads },
            context: { disableRevalidate: true },
          })
          .catch(() => order)
      }
      // App «abTests»: the A/B tests the buyer saw (cookie bh-abx) for the results (lib/ab.server)
      if (featureOn('abTests')) {
        const ab = exposedOf(req.headers)
        if (ab.length) {
          order = await payload
            .update({
              collection: 'orders',
              id: order.id,
              overrideAccess: true,
              data: { ab },
              context: { disableRevalidate: true },
            })
            .catch(() => order)
        }
      }
      // The unfinished checkout closes; a buyer the shop brought back marks the order recovered; managers hear of it
      await markOrdered(payload, body.draftKey, order).catch((e) => logError('draft close', e))
      // Emails: the buyer's confirmation (a card order: once it's paid) and the managers' copy
      // (or already paid: bonuses / a gift certificate covered the whole sum)
      // (a cash order with a prepayment: once the prepayment is paid — lib/checkout/settle.server)
      const cardFirst =
        (order.payment?.type === 'card' && order.paymentStatus !== 'paid') || awaitsPrepay(order)
      if (!cardFirst) {
        void orderPlaced(payload, order)
        smsOrderPlaced(payload, order)
        void sendPurchase(payload, order)
      }
      void managerNewOrder(payload, order)
      // «Хочу отримувати знижки» with an email → the newsletter (Subscribers → SendPulse)
      if (body.form?.subscribe && order.customerEmail) {
        const { totalDocs } = await payload.count({
          collection: 'subscribers',
          where: { email: { equals: order.customerEmail } },
          overrideAccess: true,
        })
        if (!totalDocs) {
          await payload
            .create({
              collection: 'subscribers',
              overrideAccess: true,
              data: {
                email: order.customerEmail,
                name: order.contact?.fullName,
                phone: order.contact?.phone,
                source: 'checkout',
              },
            })
            .catch((e) => logError('subscribe', e))
        }
      }
      void notify(payload, 'newOrder', {
        title: `🛒 Нове замовлення №${order.orderNumber}`,
        lines: [
          ['Покупець', order.contact?.fullName],
          ['Телефон', order.contact?.phone],
          ['Доставка', order.delivery?.summary],
          [
            'Оплата',
            order.payment?.type === 'card'
              ? 'картка'
              : order.payment?.type === 'bank'
                ? 'переказ'
                : awaitsPrepay(order)
                  ? `при отриманні, передоплата ${formatUAH(order.payment?.prepay ?? 0)} (очікуємо)`
                  : 'при отриманні',
          ],
          ...(order.payment?.risk
            ? [['⚠️ Перевірити', order.payment.risk] as [string, string]]
            : []),
          ['Сума', formatUAH(order.amount ?? 0)],
          ...(order.contact?.giftNote
            ? [['Подарунок', 'так — див. листівку в замовленні'] as [string, string]]
            : []),
        ],
        buttons: [['Відкрити замовлення', `${siteUrl()}/admin/collections/orders/${order.id}`]],
      })
      if ((order.payment?.type === 'card' && (order.amount ?? 0) > 0) || awaitsPrepay(order)) {
        return {
          status: 200,
          body: {
            ok: true,
            order: order.orderNumber,
            payment: cardPayment(order, origin),
            redirect: thankYouPath(order),
          },
        }
      }
      return {
        status: 200,
        body: { ok: true, order: order.orderNumber, redirect: thankYouPath(order) },
      }
    } catch (e) {
      logError('checkout', e)
      return {
        status: 500,
        body: {
          ok: false,
          message: 'Не вдалося оформити замовлення. Спробуйте ще раз або напишіть нам.',
        },
      }
    }
  })
  return Response.json(answer, { status })
}
