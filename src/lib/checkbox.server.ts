// Fiscal receipts through Checkbox (ПРРО, server only; API https://api.checkbox.ua/api/openapi.json): the cashier
// signs in (CHECKBOX_PIN with the licence key, or CHECKBOX_LOGIN / CHECKBOX_PASSWORD; the token is kept until refused), a shift is opened when none is open
// (X-License-Key: CHECKBOX_LICENSE_KEY), and a sell receipt is made from the order — its lines (price in kopecks per
// 1 pc, quantity ×1000), the quantity-break and promo discounts spread over the lines as per-line discounts so the
// lines add up to what was paid, one cashless payment of the total, the buyer's email to receive the receipt.
// The receipt id, fiscal number and the tax service link go onto the order. A test cash register (Checkbox cabinet)
// makes test receipts with the same calls. CHECKBOX_API_URL changes the server (default https://api.checkbox.ua).
import { randomUUID } from 'node:crypto'
import type { Payload } from 'payload'

import type { Order } from '@/payload-types'

import type { OrderLine } from './checkout/placeOrder.server'

const API = () => (process.env.CHECKBOX_API_URL || 'https://api.checkbox.ua').replace(/\/$/, '')
export const checkboxConfigured = () =>
  !!(process.env.CHECKBOX_LICENSE_KEY && (process.env.CHECKBOX_PIN || (process.env.CHECKBOX_LOGIN && process.env.CHECKBOX_PASSWORD)))

let token: string | null = null

async function call<T>(method: string, path: string, body?: unknown, retry = true): Promise<T> {
  if (!token) token = await signIn()
  const r = await fetch(`${API()}/api/v1${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      'X-License-Key': process.env.CHECKBOX_LICENSE_KEY ?? '',
      'X-Client-Name': 'payload-shop',
      'X-Client-Version': '1.0',
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    cache: 'no-store',
  })
  if (r.status === 401 && retry) {
    token = null
    return call(method, path, body, false)
  }
  const d = (await r.json().catch(() => ({}))) as T & { message?: string; detail?: unknown }
  if (!r.ok) throw new Error(`Checkbox ${r.status}: ${d.message ?? ''} ${d.detail ? JSON.stringify(d.detail).slice(0, 300) : ''}`.trim())
  return d
}

async function signIn() {
  // The cashier's PIN with the cash register's licence key, or the cashier's login and password
  const pin = process.env.CHECKBOX_PIN
  const r = await fetch(`${API()}/api/v1/cashier/${pin ? 'signinPinCode' : 'signin'}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(pin ? { 'X-License-Key': process.env.CHECKBOX_LICENSE_KEY ?? '' } : {}) },
    body: JSON.stringify(pin ? { pin_code: pin } : { login: process.env.CHECKBOX_LOGIN, password: process.env.CHECKBOX_PASSWORD }),
    cache: 'no-store',
  })
  const d = (await r.json().catch(() => ({}))) as { access_token?: string; message?: string }
  if (!r.ok || !d.access_token) throw new Error(`Checkbox: вхід касира не вдався (${d.message ?? r.status})`)
  return d.access_token
}

type Shift = { id: string; status: 'CREATED' | 'OPENING' | 'OPENED' | 'CLOSING' | 'CLOSED' }
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** An open shift for the cashier: the current one, or a new one (it opens within seconds). */
async function ensureShift() {
  let shift = await call<Shift | null>('GET', '/cashier/shift').catch(() => null)
  if (!shift || shift.status === 'CLOSED' || shift.status === 'CLOSING') {
    shift = await call<Shift>('POST', '/shifts', { id: randomUUID() })
  }
  for (let i = 0; i < 15 && shift.status !== 'OPENED'; i++) {
    await wait(1000)
    shift = await call<Shift>('GET', '/cashier/shift')
  }
  if (shift.status !== 'OPENED') throw new Error('Checkbox: зміна не відкрилась')
  return shift
}

/** The receipt body for an order: lines with their share of the discounts (bonuses count as a discount), the
 * cashless payment of what was paid, and the gift certificate's part as its own payment (the certificate was a
 * prepayment: its sale got no receipt, its use is fiscalised here). */
export function receiptPayload(order: Order) {
  const lines = (order.lines ?? []) as OrderLine[]
  const gross = lines.reduce((s, l) => s + l.price * l.quantity, 0)
  const gift = order.totals?.giftCard ?? 0
  const total = (order.amount ?? 0) + gift
  let left = Math.max(0, gross - total)
  const goods = lines.map((l, i) => {
    const sum = l.price * l.quantity
    // The discount spread by each line's share; the last line takes the rounding rest
    const off = i === lines.length - 1 ? left : Math.min(left, Math.round(((gross - total) * sum) / Math.max(1, gross)))
    left -= off
    return {
      good: { code: `${l.product}${l.variant ? `-${l.variant}` : ''}`, name: (l.options ? `${l.title} (${l.options})` : l.title).slice(0, 256), price: l.price },
      quantity: l.quantity * 1000,
      ...(off > 0 ? { discounts: [{ type: 'DISCOUNT', mode: 'VALUE', value: off, name: 'Знижка' }] } : {}),
    }
  })
  return {
    id: randomUUID(),
    header: `Замовлення №${order.orderNumber}`,
    goods,
    payments: [
      ...((order.amount ?? 0) > 0 ? [{ type: 'CASHLESS', value: order.amount ?? 0, label: order.payment?.type === 'card' ? 'Картка (WayForPay)' : 'Безготівкова оплата' }] : []),
      ...(gift > 0 ? [{ type: 'CASHLESS', value: gift, label: `Подарунковий сертифікат ${order.totals?.giftCardCode ?? ''}`.trim() }] : []),
    ],
    ...(order.customerEmail ? { delivery: { emails: [order.customerEmail] } } : {}),
  }
}

type Receipt = { id: string; status: string; fiscal_code?: string | null; tax_url?: string | null }

/** Makes the order's fiscal receipt (once) and keeps it on the order; the error is kept too, never thrown. */
export async function issueReceipt(payload: Payload, order: Order) {
  if (!checkboxConfigured()) return { ok: false as const, message: 'Checkbox не підключено' }
  if (order.payment?.receiptId) return { ok: true as const, receiptId: order.payment.receiptId }
  try {
    await ensureShift()
    let receipt = await call<Receipt>('POST', '/receipts/sell', receiptPayload(order))
    for (let i = 0; i < 10 && receipt.status !== 'DONE' && receipt.status !== 'ERROR'; i++) {
      await wait(1000)
      receipt = await call<Receipt>('GET', `/receipts/${receipt.id}`)
    }
    await payload.update({
      collection: 'orders',
      id: order.id,
      overrideAccess: true,
      data: {
        payment: {
          ...order.payment,
          receiptId: receipt.id,
          receiptFiscalCode: receipt.fiscal_code ?? '',
          receiptUrl: receipt.tax_url ?? '',
          receiptError: receipt.status === 'ERROR' ? 'Checkbox: чек з помилкою' : '',
        },
      },
    })
    return { ok: true as const, receiptId: receipt.id }
  } catch (e) {
    const message = (e as Error).message
    payload.logger.error(`receipt №${order.orderNumber}: ${message}`)
    await payload
      .update({ collection: 'orders', id: order.id, overrideAccess: true, data: { payment: { ...order.payment, receiptError: message.slice(0, 250) } } })
      .catch(() => {})
    return { ok: false as const, message }
  }
}
