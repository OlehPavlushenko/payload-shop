// POST /next/gift-card { amount (₴), recipientName, recipientEmail, message, buyerName, buyerEmail, buyerPhone, key,
// company }: buys a gift certificate (the /gift-card page). The sum is checked against the settings (offered sums or
// own sum within min–max); the order is a card prepayment only (an electronic certificate has nothing to hand over
// on delivery), with one line «Подарунковий сертифікат N ₴» and the recipient in orders.gift. Once WayForPay says
// paid, lib/orderMoney.server issues the certificate and e-mails the recipient. Same-origin; «company» is a honeypot;
// one «key» per purchase (a repeat gets the same answer). Answers { ok, payment: { action, fields } } or an error.
// Uses the Payload Local API and lib/checkout (placeOrder.server cardPayment / nextNumber).
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { originOf } from '@/lib/checkout/origin'
import { formatPhone } from '@/lib/checkout/options'
import { cardPayment, nextNumber } from '@/lib/checkout/placeOrder.server'
import { GIFT_DEFAULTS, giftAmounts } from '@/lib/giftCards'

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const answers = new Map<string, { at: number; body: Record<string, unknown>; status: number }>()
const str = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max)

export async function POST(req: NextRequest): Promise<Response> {
  const origin = originOf(req)
  const from = req.headers.get('origin')
  if (from && from !== origin) return Response.json({ ok: false, message: 'Доступ заборонено' }, { status: 403 })
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!b || b.company) return Response.json({ ok: false, message: 'Перевірте дані форми' }, { status: 400 })
  const key = typeof b.key === 'string' && /^[\w-]{8,64}$/.test(b.key) ? b.key : null
  const now = Date.now()
  for (const [k, v] of answers) if (now - v.at > 30 * 60_000) answers.delete(k)
  if (key && answers.has(key)) {
    const a = answers.get(key)!
    return Response.json(a.body, { status: a.status })
  }

  const payload = await getPayload({ config: configPromise })
  const settings = await payload.findGlobal({ slug: 'checkout-settings', depth: 0, overrideAccess: true })
  const gc = settings.giftCards
  if (gc?.enabled === false) return Response.json({ ok: false, message: 'Сертифікати зараз не продаються.' }, { status: 503 })

  // The sum: one of the offered, or an own one within the limits (whole hryvnias)
  const amount = Math.round(Number(b.amount))
  const min = gc?.min ?? GIFT_DEFAULTS.min
  const max = gc?.max ?? GIFT_DEFAULTS.max
  const errors: Record<string, string> = {}
  if (!giftAmounts(gc?.amounts).includes(amount) && !(amount >= min && amount <= max)) errors.amount = `Сума від ${min} до ${max} ₴`
  const recipientName = str(b.recipientName, 80)
  const recipientEmail = str(b.recipientEmail, 160).toLowerCase()
  const message = str(b.message, 300)
  const buyerName = str(b.buyerName, 120).replace(/\s+/g, ' ')
  const buyerEmail = str(b.buyerEmail, 160).toLowerCase()
  const buyerPhone = formatPhone(str(b.buyerPhone, 40))
  if (!recipientName) errors.recipientName = 'Вкажіть, кому сертифікат'
  if (!EMAIL.test(recipientEmail)) errors.recipientEmail = 'Вкажіть email отримувача'
  if (buyerName.length < 2) errors.buyerName = 'Вкажіть ваше імʼя'
  if (!EMAIL.test(buyerEmail)) errors.buyerEmail = 'Вкажіть ваш email — надішлемо підтвердження'
  if (Object.keys(errors).length) return Response.json({ ok: false, message: 'Перевірте виділені поля', errors }, { status: 400 })

  const kop = amount * 100
  let order = null
  for (let attempt = 0; attempt < 5 && !order; attempt++) {
    try {
      order = await payload.create({
        collection: 'orders',
        overrideAccess: true,
        data: {
          orderNumber: (await nextNumber(payload)) + attempt,
          items: [],
          customerEmail: buyerEmail,
          status: 'processing',
          amount: kop,
          currency: 'UAH',
          paymentStatus: 'pending',
          contact: { fullName: buyerName, phone: buyerPhone, dontCall: true },
          delivery: { summary: `Електронний сертифікат на ${recipientEmail}`, free: true },
          payment: { type: 'card' },
          totals: { subtotal: kop },
          gift: { recipientName, recipientEmail, message },
          lines: [{ product: 0, variant: null, title: 'Подарунковий сертифікат', options: `${amount} ₴ · для ${recipientName}`, slug: '', image: null, price: kop, quantity: 1 }],
        },
      })
    } catch (e) {
      if (!/unique|orderNumber|order_number/i.test(String((e as Error).message))) throw e
    }
  }
  if (!order) return Response.json({ ok: false, message: 'Не вдалося зберегти. Спробуйте ще раз.' }, { status: 503 })
  const body = { ok: true, order: order.orderNumber, payment: cardPayment(order, origin) }
  if (key) answers.set(key, { at: now, body, status: 200 })
  return Response.json(body)
}
