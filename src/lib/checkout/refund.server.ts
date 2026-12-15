// «Повернення коштів» (server only): the refund of a whole order or of chosen lines, decided here, never in the browser.
// Rule for the sums (docs/REFUNDS.md):
// - a line's value is what the discounts engine stored on it (lines[i].total: price × quantity minus that line's own
//   discounts, lib/discounts/orderLines; older orders: the discounts spread by each line's share of the goods, like
//   the fiscal receipt); a refund of q pcs takes q/qty of it;
// - that value is given back by the means the order was paid with, in the same proportions: the money part (card →
//   WayForPay REFUND; cash on delivery / transfer → «повернуто вручну» with how), the certificate part (back onto the
//   gift card) and the bonus part (back onto the bonus balance); the last refund takes exactly what is left, so the
//   parts never drift by a kopeck; earned bonuses not yet void lose the refunded share;
// - delivery is paid to the carrier, not to the shop, so it isn't part of the refund.
// Then: a return receipt in Checkbox (is_return goods, related to the original receipt, the same payment kinds) when
// the order had one, goods back to stock if ticked, the order's refunds log, status «Частково повернене» / «Повернене»
// and payment «Частково повернуто» / «Гроші повернуто», a letter to the buyer (the Telegram status hook tells a
// subscribed buyer). Uses the Payload Local API, node:crypto, lib/checkbox.server and lib/checkout/wayforpay.server.
import { returnStock, type StockItem } from '@/lib/stock.server'
import { lineValues } from '@/lib/discounts/orderLines'
import { createHmac, randomUUID } from 'node:crypto'
import type { Payload } from 'payload'

import { checkboxConfigured, refundReceipt } from '@/lib/checkbox.server'
import type { Order } from '@/payload-types'

import type { OrderLine } from './placeOrder.server'
import { isTestMerchant, wfpCreds } from './wayforpay.server'

export type RefundRequest = { all?: boolean; lines?: { index: number; quantity: number }[] }
export type RefundPart = { index: number; title: string; quantity: number; price: number; value: number }
export type RefundPlan = {
  lines: RefundPart[]
  goods: number
  money: number
  gift: number
  bonus: number
  bonusVoid: number
  full: boolean
}
type Refunds = NonNullable<Order['refunds']>
type Refund = Refunds[number]

export const REFUND_REASONS = [
  { value: 'return', label: 'Повернув товар' },
  { value: 'defect', label: 'Брак / пошкодження' },
  { value: 'wrong', label: 'Не той товар' },
  { value: 'cancel', label: 'Скасування після оплати' },
  { value: 'other', label: 'Інше' },
]
export const MANUAL_METHODS = [
  { value: 'transfer', label: 'Переказ на картку' },
  { value: 'cash', label: 'Готівкою' },
  { value: 'other', label: 'Інше' },
]

/** May this order be refunded now? Money must have been taken (or the order covered by a certificate / bonuses). */
export function refundable(order: Order) {
  if (order.status === 'cancelled' || order.status === 'refunded') return 'Замовлення вже скасоване або повернене.'
  const paid = order.paymentStatus === 'paid' || order.paymentStatus === 'partiallyRefunded'
  const codTaken = order.payment?.type === 'cod' && order.status === 'completed'
  if (!paid && !codTaken) return 'Кошти ще не отримані — замовлення можна просто скасувати.'
  return null
}

/** What was refunded before, by line and by part. */
function before(order: Order) {
  const qty = new Map<number, number>()
  const sums = { goods: 0, money: 0, gift: 0, bonus: 0, bonusVoid: 0 }
  for (const r of order.refunds ?? []) {
    for (const l of (r.lines ?? []) as RefundPart[]) qty.set(l.index, (qty.get(l.index) ?? 0) + l.quantity)
    sums.goods += r.goods ?? 0
    sums.money += r.money ?? 0
    sums.gift += r.gift ?? 0
    sums.bonus += r.bonus ?? 0
    sums.bonusVoid += r.bonusVoid ?? 0
  }
  return { qty, sums }
}

/** The refund's sums for a request, or the reason it can't be done. */
export function planRefund(order: Order, req: RefundRequest): RefundPlan | { error: string } {
  const why = refundable(order)
  if (why) return { error: why }
  const lines = (order.lines ?? []) as OrderLine[]
  if (!lines.length) return { error: 'У замовленні немає товарів.' }
  const values = lineValues(order)
  const prev = before(order)
  const left = lines.map((l, i) => l.quantity - (prev.qty.get(i) ?? 0))

  const wanted = new Map<number, number>()
  if (req.all) left.forEach((q, i) => q > 0 && wanted.set(i, q))
  else
    for (const w of req.lines ?? []) {
      const i = Math.floor(Number(w.index))
      const q = Math.floor(Number(w.quantity))
      if (!lines[i] || q <= 0) continue
      if (q > left[i]) return { error: `«${lines[i].title}»: можна повернути не більше ${left[i]} шт.` }
      wanted.set(i, q)
    }
  if (!wanted.size) return { error: 'Оберіть, що повертаємо.' }

  const parts: RefundPart[] = [...wanted].map(([i, q]) => ({
    index: i,
    title: lines[i].options ? `${lines[i].title} (${lines[i].options})` : lines[i].title,
    quantity: q,
    price: lines[i].price,
    value: Math.round((values[i] * q) / lines[i].quantity),
  }))
  const full = left.every((q, i) => q === (wanted.get(i) ?? 0))

  const t = order.totals ?? {}
  const B = t.bonusSpent ?? 0
  const G = t.giftCard ?? 0
  const M = order.amount ?? 0
  const paidGoods = M + B + G
  const E = t.bonusEarned ?? 0

  if (full) {
    // The last refund takes exactly what is left of each part
    return {
      lines: parts,
      goods: paidGoods - prev.sums.goods,
      money: M - prev.sums.money,
      gift: G - prev.sums.gift,
      bonus: B - prev.sums.bonus,
      bonusVoid: E - prev.sums.bonusVoid,
      full,
    }
  }
  const goods = Math.min(parts.reduce((s, p) => s + p.value, 0), paidGoods - prev.sums.goods)
  const share = (x: number) => (paidGoods ? (goods * x) / paidGoods : 0)
  // Bonuses move in whole hryvnias (1 бонус = 1 ₴); the rounding rest goes with the money
  const bonus = Math.min(Math.floor(share(B) / 100) * 100, B - prev.sums.bonus)
  const gift = Math.min(Math.round(share(G)), G - prev.sums.gift)
  const money = Math.min(goods - bonus - gift, M - prev.sums.money)
  const bonusVoid = Math.min(Math.floor(share(E) / 100) * 100, E - prev.sums.bonusVoid)
  return { lines: parts, goods: money + gift + bonus, money, gift, bonus, bonusVoid, full }
}

// ── WayForPay REFUND ──
async function wfpRefund(order: Order, amount: number, comment: string) {
  const ref = order.payment?.reference
  if (!ref) return { ok: false, status: 'Немає номера платежу WayForPay — поверніть вручну в кабінеті WayForPay' }
  const { login, secret } = wfpCreds()
  const sum = Number((amount / 100).toFixed(2))
  const merchantSignature = createHmac('md5', secret).update([login, ref, sum, 'UAH'].join(';')).digest('hex')
  try {
    const r = await fetch('https://api.wayforpay.com/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ transactionType: 'REFUND', merchantAccount: login, orderReference: ref, amount: sum, currency: 'UAH', comment: comment.slice(0, 200) || 'Повернення', merchantSignature, apiVersion: 1 }),
      cache: 'no-store',
    })
    const d = (await r.json().catch(() => ({}))) as { transactionStatus?: string; reason?: string; reasonCode?: number | string }
    const tx = String(d.transactionStatus ?? '')
    const ok = ['Refunded', 'Voided', 'RefundInProcessing'].includes(tx)
    return { ok, status: `${tx || 'немає статусу'}${d.reasonCode ? ` ${d.reasonCode}` : ''}${d.reason ? ` ${d.reason}` : ''}`.trim() }
  } catch (e) {
    return { ok: false, status: `WayForPay недоступний: ${(e as Error).message}` }
  }
}

// ── Certificate and bonus parts back ──
async function giftBack(payload: Payload, order: Order, amount: number) {
  const code = order.totals?.giftCardCode
  if (!amount || !code) return
  const { docs } = await payload.find({ collection: 'gift-cards', where: { code: { equals: code } }, limit: 1, depth: 0, overrideAccess: true })
  const card = docs[0]
  if (!card) return
  let rest = amount
  // The order's use shrinks by what came back (a later cancellation then returns only the rest)
  const uses = (card.uses ?? []).map((u) => {
    if (u.orderNumber !== order.orderNumber || u.returned || !rest) return u
    const take = Math.min(rest, u.amount ?? 0)
    rest -= take
    const left = (u.amount ?? 0) - take
    return { ...u, amount: left, returned: left === 0 }
  })
  await payload.update({ collection: 'gift-cards', id: card.id, overrideAccess: true, data: { balance: (card.balance ?? 0) + amount, uses } })
}

async function bonusBack(payload: Payload, order: Order, back: number, voidEarned: number) {
  const n = order.orderNumber
  if (!n || (!back && !voidEarned)) return
  const { docs } = await payload.find({
    collection: 'bonus-entries',
    where: { and: [{ orderNumber: { equals: n } }, { status: { not_equals: 'void' } }] },
    pagination: false,
    depth: 0,
    overrideAccess: true,
  })
  // The spent entry (negative) shrinks by what comes back; the earned one by the refunded share
  for (const e of docs) {
    const amt = e.amount ?? 0
    let next = amt
    if (e.kind === 'spent' && back) next = Math.min(0, amt + back)
    if (e.kind === 'earned' && voidEarned) next = Math.max(0, amt - voidEarned)
    if (next === amt) continue
    await payload.update({ collection: 'bonus-entries', id: e.id, overrideAccess: true, data: next === 0 ? { amount: 0, status: 'void' } : { amount: next } })
  }
}

async function restock(payload: Payload, order: Order, parts: RefundPart[]) {
  const lines = (order.lines ?? []) as OrderLine[]
  const items: StockItem[] = []
  for (const p of parts) {
    const l = lines[p.index]
    if (l) items.push({ collection: l.variant ? 'variants' : 'products', id: (l.variant ?? l.product) as number, qty: p.quantity })
  }
  await returnStock(payload, items, `Повернення №${order.orderNumber}`)
}

export type RefundInput = RefundRequest & { reason?: string; restock?: boolean; method?: string; comment?: string; by?: string }

// One refund at a time per order (two clicks / two managers must not give the money back twice). Not the stock queue
// (lib/stock.server oneAtATime): restock → returnStock queues itself there and would wait on us.
const refundLocks = new Map<number | string, Promise<unknown>>()

/** Makes the refund: money (WayForPay or by hand), the return receipt, certificate and bonus parts, stock, the log.
 * Runs alone per order and plans against the order as saved now, not as the caller loaded it. */
export function executeRefund(payload: Payload, order: Order, input: RefundInput) {
  const prev = refundLocks.get(order.id) ?? Promise.resolve()
  const run = prev
    .catch(() => {})
    .then(async () => {
      const fresh = await payload.findByID({ collection: 'orders', id: order.id, depth: 0, overrideAccess: true })
      return refundNow(payload, fresh, input)
    })
  refundLocks.set(order.id, run)
  void run.finally(() => {
    if (refundLocks.get(order.id) === run) refundLocks.delete(order.id)
  }).catch(() => {})
  return run
}

async function refundNow(payload: Payload, order: Order, input: RefundInput) {
  const plan = planRefund(order, input)
  if ('error' in plan) return { ok: false as const, message: plan.error }
  const comment = String(input.comment ?? '').trim().slice(0, 500)
  const reason = REFUND_REASONS.some((r) => r.value === input.reason) ? input.reason! : 'other'
  const card = order.payment?.type === 'card' && !!order.payment?.reference

  // 1. The money — first, so a declined card refund changes nothing else
  let method = 'none'
  let wfpStatus = ''
  if (plan.money > 0) {
    if (card) {
      const w = await wfpRefund(order, plan.money, comment || `Повернення по замовленню №${order.orderNumber}`)
      method = 'card'
      if (!w.ok) {
        if (!isTestMerchant()) return { ok: false as const, message: `WayForPay не повернув кошти: ${w.status}` }
        // The public test merchant has no real payment to give back: the rest is still done, marked
        wfpStatus = `тестовий режим: повернення не відправлено (${w.status})`
      } else wfpStatus = w.status
    } else {
      if (!MANUAL_METHODS.some((m) => m.value === input.method)) return { ok: false as const, message: 'Вкажіть, як повернули кошти: переказ на картку чи готівкою.' }
      method = input.method!
    }
  }

  // 2. The return receipt, if the order had a fiscal receipt
  let receipt: { id?: string; url?: string; fiscal?: string; error?: string } = {}
  if (order.payment?.receiptId && plan.money + plan.gift > 0) {
    if (!checkboxConfigured()) receipt = { error: 'Checkbox не підключено — чек повернення не видано' }
    else receipt = await refundReceipt(order, plan)
  }

  // 3. Certificate and bonus parts, stock
  await giftBack(payload, order, plan.gift)
  await bonusBack(payload, order, plan.bonus, plan.bonusVoid)
  if (input.restock) await restock(payload, order, plan.lines)

  // 4. The log and the order's state
  const entry: Refund = {
    id: randomUUID().replace(/-/g, '').slice(0, 24),
    at: new Date().toISOString(),
    by: input.by ?? '',
    reason: reason as Refund['reason'],
    lines: plan.lines,
    goods: plan.goods,
    money: plan.money,
    gift: plan.gift,
    bonus: plan.bonus,
    bonusVoid: plan.bonusVoid,
    method: method as Refund['method'],
    wfpStatus,
    restocked: !!input.restock,
    receiptId: receipt.id ?? '',
    receiptUrl: receipt.url ?? '',
    receiptFiscalCode: receipt.fiscal ?? '',
    receiptError: receipt.error ?? '',
    comment,
  }
  const updated = await payload.update({
    collection: 'orders',
    id: order.id,
    overrideAccess: true,
    depth: 0,
    // The money parts were settled here: the order money hook must not return them a second time
    context: { moneySkip: true },
    data: {
      refunds: [...(order.refunds ?? []), entry],
      status: plan.full ? 'refunded' : 'partiallyRefunded',
      paymentStatus: plan.full ? 'refunded' : 'partiallyRefunded',
    },
  })
  if (plan.full) {
    const { blockBoughtCard } = await import('@/lib/orderMoney.server')
    await blockBoughtCard(payload, updated).catch((e) => payload.logger.error(`refund №${order.orderNumber}: certificate: ${(e as Error).message}`))
  }
  const { orderRefunded } = await import('@/lib/emails.server')
  void orderRefunded(payload, updated, entry)
  return { ok: true as const, order: updated, refund: entry }
}

/** The refunded money and certificate sums of an order (for revenue: what the shop finally kept). */
export const refundedSum = (o: Pick<Order, 'refunds'>) => (o.refunds ?? []).reduce((s, r) => s + (r.money ?? 0), 0)
