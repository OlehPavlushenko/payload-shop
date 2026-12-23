// POST /next/gift-card { amount (₴), recipientName, recipientEmail, message, buyerName, buyerEmail, buyerPhone, key,
// company }: buys a gift certificate (the /gift-card page). The sum is checked against the settings (offered sums or
// own sum within min–max); the order is a card prepayment only (an electronic certificate has nothing to hand over
// on delivery), with one line «Подарунковий сертифікат N ₴» and the recipient in orders.gift. Once WayForPay says
// paid, lib/orderMoney.server issues the certificate and e-mails the recipient. Same-origin; «company» is a honeypot;
// one «key» per purchase (a repeat gets the same answer). Answers { ok, payment: { action, fields } } or an error.
// Uses the Payload Local API and lib/checkout (orderPay.server cardPayment, orderCreate.server createWithNumber).
import { fail } from '@/lib/api.server'
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { originOf } from '@/lib/checkout/origin'
import { ipOf, rateLimit, sameOrigin } from '@/lib/http.server'
import { formatPhone } from '@/lib/phone'
import { cardPayment } from '@/lib/checkout/orderPay.server'
import { createWithNumber } from '@/lib/checkout/orderCreate.server'
import { GIFT_DEFAULTS, giftAmounts } from '@/lib/giftCards'

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const answers = new Map<string, { at: number; body: Record<string, unknown>; status: number }>()
const str = (v: unknown, max: number) =>
  String(v ?? '')
    .trim()
    .slice(0, max)

export async function POST(req: NextRequest): Promise<Response> {
  const origin = originOf(req)
  if (!sameOrigin(req)) return fail('Доступ заборонено', 403)
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null
  if (!b || b.company) return fail('Перевірте дані форми', 400)
  const key = typeof b.key === 'string' && /^[\w-]{8,64}$/.test(b.key) ? b.key : null
  const now = Date.now()
  for (const [k, v] of answers) if (now - v.at > 30 * 60_000) answers.delete(k)
  if (key && answers.has(key)) {
    const a = answers.get(key)!
    return Response.json(a.body, { status: a.status })
  }

  const payload = await getPayload({ config: configPromise })
  const settings = await payload.findGlobal({
    slug: 'checkout-settings',
    depth: 0,
    overrideAccess: true,
  })
  const gc = settings.giftCards
  if (gc?.enabled === false) return fail('Сертифікати зараз не продаються.', 503)

  // The sum: one of the offered, or an own one within the limits (whole hryvnias)
  const amount = Math.round(Number(b.amount))
  const min = gc?.min ?? GIFT_DEFAULTS.min
  const max = gc?.max ?? GIFT_DEFAULTS.max
  const errors: Record<string, string> = {}
  if (!giftAmounts(gc?.amounts).includes(amount) && !(amount >= min && amount <= max))
    errors.amount = `Сума від ${min} до ${max} ₴`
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
  if (Object.keys(errors).length)
    return Response.json({ ok: false, message: 'Перевірте виділені поля', errors }, { status: 400 })

  // Every purchase makes an order: as many per address as the checkout takes in a bad hour, not a flood
  if (!rateLimit(`gift-card:${ipOf(req)}`, 10, 60 * 60_000))
    return fail('Забагато спроб. Спробуйте за годину.', 429)

  const kop = amount * 100
  const order = await createWithNumber(payload, (orderNumber) => ({
    orderNumber,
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
    lines: [
      {
        product: 0,
        variant: null,
        title: 'Подарунковий сертифікат',
        options: `${amount} ₴ · для ${recipientName}`,
        slug: '',
        image: null,
        price: kop,
        quantity: 1,
      },
    ],
  }))
  if (!order) return fail('Не вдалося зберегти. Спробуйте ще раз.', 503)
  const body = { ok: true, order: order.orderNumber, payment: cardPayment(order, origin) }
  if (key) answers.set(key, { at: now, body, status: 200 })
  return Response.json(body)
}
