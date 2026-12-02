// POST /next/checkout: the checkout page's order. Body { form, items: [{ product, variant, quantity }], code,
// key, company }. Same-origin only; «company» is a honeypot people never see (filled → refused). One «key» per
// order: a repeat (double click, retry after a timeout) gets the first answer back instead of a second order
// (kept 30 minutes in memory). Answers:
//   card       → { ok, payment: { action, fields } } — the page posts them to WayForPay
//   cod / bank → { ok, redirect } — the thank-you page (number + secret token)
//   error      → { ok: false, message, errors? } with 400 / 409 / 5xx
// Uses lib/checkout/placeOrder.server and the Payload Local API (the signed-in user becomes the order's customer).
import configPromise from '@payload-config'
import { headers as getHeaders } from 'next/headers'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { originOf } from '@/lib/checkout/origin'
import { cardPayment, placeOrder, thankYouPath } from '@/lib/checkout/placeOrder.server'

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
  const from = req.headers.get('origin')
  if (from && from !== origin) return Response.json({ ok: false, message: 'Доступ заборонено' }, { status: 403 })

  const body = (await req.json().catch(() => null)) as Record<string, any> | null
  if (!body) return Response.json({ ok: false, message: 'Порожній запит' }, { status: 400 })
  if (body.company) return Response.json({ ok: false, message: 'Перевірте дані форми' }, { status: 400 })
  const key = typeof body.key === 'string' && /^[\w-]{8,64}$/.test(body.key) ? body.key : null

  const { status, body: answer } = await remember(key, async () => {
    try {
      const payload = await getPayload({ config: configPromise })
      const { user } = await payload.auth({ headers: await getHeaders() })
      const r = await placeOrder(payload, body, user?.collection === 'users' ? user.id : null)
      if (!r.ok) return { status: r.status, body: { ok: false, message: r.message, errors: r.errors } }
      const { order } = r
      if (order.payment?.type === 'card') {
        return { status: 200, body: { ok: true, order: order.orderNumber, payment: cardPayment(order, origin), redirect: thankYouPath(order) } }
      }
      return { status: 200, body: { ok: true, order: order.orderNumber, redirect: thankYouPath(order) } }
    } catch (e) {
      console.error('checkout:', e)
      return { status: 500, body: { ok: false, message: 'Не вдалося оформити замовлення. Спробуйте ще раз або напишіть нам.' } }
    }
  })
  return Response.json(answer, { status })
}
