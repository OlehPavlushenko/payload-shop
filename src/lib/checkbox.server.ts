// Fiscal receipts through Checkbox (ПРРО, server only; API https://api.checkbox.ua/api/openapi.json): the cashier
// signs in (CHECKBOX_PIN with the licence key, or CHECKBOX_LOGIN / CHECKBOX_PASSWORD; the token is kept until refused), a shift is opened when none is open
// (X-License-Key: CHECKBOX_LICENSE_KEY), and a sell receipt is made from the order — its lines (price in kopecks per
// 1 pc, quantity ×1000; a gift goes as its own 1 ₴ line), each line's discount as stored by the discounts engine
// (lib/discounts/orderLines: the line's own discounts plus its share of the bonuses) so the lines add up to what
// was paid, one cashless payment of the total, the buyer's email to receive the receipt.
// The receipt id, fiscal number and the tax service link go onto the order. A test cash register (Checkbox cabinet)
// makes test receipts with the same calls. CHECKBOX_API_URL changes the server (default https://api.checkbox.ua).
// refundReceipt: the return receipt for a refund (lib/checkout/refund.server) — the refunded goods with is_return,
// related to the original receipt, the money and certificate parts paid back as the original's payment kinds.
import { receiptOffs } from '@/lib/discounts/orderLines'
import { randomUUID } from 'node:crypto'
import type { Payload } from 'payload'

import type { Order } from '@/payload-types'
import type { ChangeSource } from '@/lib/changeLog.server'

import type { OrderLine } from './checkout/placeOrder.server'
import { logBlocked, outboundOff } from './notify.server'

const API = () => (process.env.CHECKBOX_API_URL || 'https://api.checkbox.ua').replace(/\/$/, '')
// OUTBOUND_OFF=1 (smoke tests): counts as not configured, and any call is refused before the network
export const checkboxConfigured = () =>
  !outboundOff() &&
  !!(
    process.env.CHECKBOX_LICENSE_KEY &&
    (process.env.CHECKBOX_PIN || (process.env.CHECKBOX_LOGIN && process.env.CHECKBOX_PASSWORD))
  )

let token: string | null = null

async function call<T>(method: string, path: string, body?: unknown, retry = true): Promise<T> {
  if (outboundOff()) {
    logBlocked(`checkbox ${method} ${path}`)
    throw new Error('Checkbox: OUTBOUND_OFF')
  }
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
  if (!r.ok)
    throw new Error(
      `Checkbox ${r.status}: ${d.message ?? ''} ${d.detail ? JSON.stringify(d.detail).slice(0, 300) : ''}`.trim(),
    )
  return d
}

async function signIn() {
  // The cashier's PIN with the cash register's licence key, or the cashier's login and password
  const pin = process.env.CHECKBOX_PIN
  const r = await fetch(`${API()}/api/v1/cashier/${pin ? 'signinPinCode' : 'signin'}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(pin ? { 'X-License-Key': process.env.CHECKBOX_LICENSE_KEY ?? '' } : {}),
    },
    body: JSON.stringify(
      pin
        ? { pin_code: pin }
        : { login: process.env.CHECKBOX_LOGIN, password: process.env.CHECKBOX_PASSWORD },
    ),
    cache: 'no-store',
  })
  const d = (await r.json().catch(() => ({}))) as { access_token?: string; message?: string }
  if (!r.ok || !d.access_token)
    throw new Error(`Checkbox: вхід касира не вдався (${d.message ?? r.status})`)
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
  const gift = order.totals?.giftCard ?? 0
  const offs = receiptOffs(order)
  const goods = lines.map((l, i) => {
    const off = offs[i] ?? 0
    const name = l.options ? `${l.title} (${l.options})` : l.title
    return {
      good: {
        code: `${l.product}${l.variant ? `-${l.variant}` : ''}`,
        name: ((l as { gift?: boolean }).gift ? `Подарунок: ${name}` : name).slice(0, 256),
        price: l.price,
      },
      quantity: l.quantity * 1000,
      ...(off > 0
        ? { discounts: [{ type: 'DISCOUNT', mode: 'VALUE', value: off, name: 'Знижка' }] }
        : {}),
    }
  })
  return {
    id: randomUUID(),
    header: `Замовлення №${order.orderNumber}`,
    goods,
    payments: [
      ...((order.amount ?? 0) > 0
        ? [
            {
              type: 'CASHLESS',
              value: order.amount ?? 0,
              label: order.payment?.type === 'card' ? 'Картка (WayForPay)' : 'Безготівкова оплата',
            },
          ]
        : []),
      ...(gift > 0
        ? [
            {
              type: 'CASHLESS',
              value: gift,
              label: `Подарунковий сертифікат ${order.totals?.giftCardCode ?? ''}`.trim(),
            },
          ]
        : []),
    ],
    ...(order.customerEmail ? { delivery: { emails: [order.customerEmail] } } : {}),
  }
}

type Receipt = { id: string; status: string; fiscal_code?: string | null; tax_url?: string | null }

/** Makes the order's fiscal receipt (once) and keeps it on the order; the error is kept too, never thrown. */
/** `source`: who asked (the order panel's staff member) for the order's «Хронологія». */
export async function issueReceipt(payload: Payload, order: Order, source?: ChangeSource) {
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
      context: source ? { changeSource: source } : undefined,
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
      .update({
        collection: 'orders',
        id: order.id,
        overrideAccess: true,
        data: { payment: { ...order.payment, receiptError: message.slice(0, 250) } },
      })
      .catch(() => {})
    return { ok: false as const, message }
  }
}

/** A return receipt (чек повернення) for a refund: the refunded quantities at the original prices with
 * is_return, the discount that brings them to what is paid back (money + certificate; bonuses count as a discount,
 * as on the sale), related to the original receipt. Waits for fiscalisation like the sale. Never throws. */
export async function refundReceipt(
  order: Order,
  plan: {
    lines: { index: number; quantity: number; price: number; title: string }[]
    money: number
    gift: number
  },
): Promise<{ id?: string; url?: string; fiscal?: string; error?: string }> {
  try {
    const lines = (order.lines ?? []) as OrderLine[]
    const gross = plan.lines.reduce((s, l) => s + l.price * l.quantity, 0)
    const back = plan.money + plan.gift
    const off = Math.max(0, gross - back)
    // Each line's discount as the sale counted it (its stored total for these pieces), so the return matches the sale
    // receipt; older lines without a total: the discount spread by price
    const stored = plan.lines.map((p) => {
      const l = lines[p.index]
      const sum = p.price * p.quantity
      return l && typeof l.total === 'number' && l.quantity
        ? Math.max(0, sum - Math.min(sum, Math.round((l.total * p.quantity) / l.quantity)))
        : null
    })
    const off1 = stored.every((d) => d !== null)
      ? (stored as number[])
      : plan.lines.map((p) => Math.round((off * p.price * p.quantity) / Math.max(1, gross)))
    // The rounding rest (or a sum that differs from what is returned) goes onto the lines that have room, last first
    let rest = off - off1.reduce((n, d) => n + d, 0)
    const disc = off1.slice()
    for (let i = disc.length - 1; i >= 0 && rest !== 0; i--) {
      const sum = plan.lines[i].price * plan.lines[i].quantity
      const d = Math.max(0, Math.min(sum, disc[i] + rest))
      rest -= d - disc[i]
      disc[i] = d
    }
    const goods = plan.lines.map((p, i) => {
      const l = lines[p.index]
      const d = disc[i]
      return {
        good: {
          code: `${l?.product ?? p.index}${l?.variant ? `-${l.variant}` : ''}`,
          name: p.title.slice(0, 256),
          price: p.price,
        },
        quantity: p.quantity * 1000,
        is_return: true,
        ...(d > 0
          ? { discounts: [{ type: 'DISCOUNT', mode: 'VALUE', value: d, name: 'Знижка' }] }
          : {}),
      }
    })
    await ensureShift()
    let receipt = await call<Receipt>('POST', '/receipts/sell', {
      id: randomUUID(),
      header: `Повернення по замовленню №${order.orderNumber}`,
      related_receipt_id: order.payment?.receiptId ?? undefined,
      goods,
      payments: [
        ...(plan.money > 0
          ? [
              {
                type: 'CASHLESS',
                value: plan.money,
                label:
                  order.payment?.type === 'card' ? 'Картка (WayForPay)' : 'Безготівкова оплата',
              },
            ]
          : []),
        ...(plan.gift > 0
          ? [
              {
                type: 'CASHLESS',
                value: plan.gift,
                label: `Подарунковий сертифікат ${order.totals?.giftCardCode ?? ''}`.trim(),
              },
            ]
          : []),
      ],
      ...(order.customerEmail ? { delivery: { emails: [order.customerEmail] } } : {}),
    })
    for (let i = 0; i < 10 && receipt.status !== 'DONE' && receipt.status !== 'ERROR'; i++) {
      await wait(1000)
      receipt = await call<Receipt>('GET', `/receipts/${receipt.id}`)
    }
    return {
      id: receipt.id,
      url: receipt.tax_url ?? '',
      fiscal: receipt.fiscal_code ?? '',
      ...(receipt.status === 'ERROR' ? { error: 'Checkbox: чек повернення з помилкою' } : {}),
    }
  } catch (e) {
    return { error: (e as Error).message.slice(0, 250) }
  }
}
