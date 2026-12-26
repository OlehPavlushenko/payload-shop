// Changing the goods of an order after the call («Змінити товари» in components/admin/OrderPanel → POST
// /api/orders/:id/manage { action: 'editPlan' | 'edit', items }): add, remove, change quantities. Prices come from the
// database again and the discounts engine runs again (automatic discounts, «Більше — вигідніше», a gift); the order's
// promo code stays applied whatever its limits say now (the order already used it: lib/discounts/server `include`).
// Bonuses and certificate money already spent stay as they were; bonuses to earn follow the new sum. Stock follows
// the difference (pieces the order already holds count as available). Only while nothing irreversible happened:
// not cancelled / shipped / received, no ТТН, not paid, no receipt, no refund. Sets are priced again from the claims
// placeOrder keeps on their first line (tagSets; older orders: the preview warns the set discount goes). A sum
// bonuses / a certificate now cover → paid; bonuses to earn appear if the new sum earns them. Runs in the stock queue
// (lib/stock.server oneAtATime) like the checkout.
// Uses lib/checkout/orderLines (heldBy, tagSets) and orderLines.server (linesFromDb, splitDiscounts), lib/discounts/
// server, lib/bonuses, stock.server.
import { formatUAH } from '@/lib/currency'
import { KYIV_TZ } from '@/lib/dates'
import type { Payload } from 'payload'

import type { Discount, Order } from '@/payload-types'
import { bonusEarned, bonusSettingsOf } from '@/lib/bonuses'
import { priceCartOnServer } from '@/lib/discounts/server'
import { oneAtATime, putBackStock, takeStock, type StockItem } from '@/lib/stock.server'

import { heldBy, tagSets, type OrderItemInput, type OrderLine } from './orderLines'
import { linesFromDb, splitDiscounts } from './orderLines.server'
import type { BundleClaim } from '@/lib/bundles'

export type EditPlan = {
  lines: OrderLine[]
  subtotal: number
  discountTotal: number
  amount: number
  /** What changes against the order now: + more to pay, − less. */
  difference: number
  warnings: string[]
}

/** Why this order can't be edited now, or null. */
export function editBlock(o: Order): string | null {
  if (o.status === 'cancelled' || o.status === 'refunded') return 'Замовлення скасоване.'
  if (o.status === 'shipped' || o.status === 'completed')
    return 'Замовлення вже відправлене — товари не змінити.'
  if (o.delivery?.waybill) return 'Вже є ТТН: спершу видаліть її, потім змінюйте товари.'
  if (o.paymentStatus === 'paid')
    return 'Замовлення оплачене — змінити товари можна через повернення коштів або нове замовлення.'
  if (o.payment?.receiptUrl) return 'Вже виданий фіскальний чек.'
  if ((o.refunds ?? []).length) return 'По замовленню вже було повернення.'
  return null
}

const cleanItems = (v: unknown): OrderItemInput[] =>
  (Array.isArray(v) ? v : [])
    .map((i) => ({
      product: Number((i as OrderItemInput)?.product),
      variant: (i as OrderItemInput)?.variant ? Number((i as OrderItemInput).variant) : null,
      quantity: Math.min(99, Math.max(1, Math.round(Number((i as OrderItemInput)?.quantity) || 1))),
    }))
    .filter((i) => Number.isInteger(i.product) && i.product > 0)
    .slice(0, 50)

/** The order's promo code as a discount document, to keep it applied (one-off codes → their discount). */
async function codeDiscount(
  payload: Payload,
  code: string | null | undefined,
): Promise<Discount | undefined> {
  if (!code) return undefined
  const own = await payload.find({
    collection: 'discounts',
    where: { code: { equals: code } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  if (own.docs[0]) return own.docs[0]
  const oneOff = await payload.find({
    collection: 'discount-codes',
    where: { code: { equals: code } },
    limit: 1,
    depth: 1,
    overrideAccess: true,
  })
  const d = oneOff.docs[0]?.discount
  return d && typeof d === 'object' ? (d as Discount) : undefined
}

type Computed =
  | { ok: false; message: string }
  | { ok: true; plan: EditPlan; stock: StockItem[]; totals: Order['totals']; earned: number }

async function compute(payload: Payload, order: Order, rawItems: unknown): Promise<Computed> {
  const block = editBlock(order)
  if (block) return { ok: false, message: block }
  const wanted = cleanItems(rawItems)
  if (!wanted.length)
    return {
      ok: false,
      message:
        'У замовленні має лишитися хоча б один товар. Щоб відмовитися від усього — «Скасувати».',
    }
  const held = heldBy(order)
  const built = await linesFromDb(payload, wanted, held)
  if (!built.ok) return { ok: false, message: built.message }
  const { lines, stock } = built
  const t = order.totals ?? {}
  const include = await codeDiscount(payload, t.discountCode)
  // «Підписка»: the lines that had the subscription discount keep it (days don't matter for the price)
  const old = (order.lines ?? []) as OrderLine[]
  const subbed = old.filter(
    (l) => !l.gift && (l.discounts ?? []).some((d) => d.id === 'subscription'),
  )
  // The sets the buyer put together (their claims on the set's first line, orders since 2026-12-15): priced again by
  // the builders' rules, so a set that still holds keeps its discount, its packaging and card
  const claims: BundleClaim[] = []
  for (const l of old) {
    const s = l.set
    if (s?.also) claims.push(...s.also)
    if (!s?.claim || s.wrap) continue
    const wrap = old.find((x) => x.set?.key === s.key && x.set.wrap)?.product ?? null
    claims.push({ ...s.claim, ...(wrap || s.card ? { gift: { wrap, card: s.card ?? '' } } : {}) })
  }
  const priced = await priceCartOnServer(payload, {
    items: lines.map((l) => ({ product: l.product, variant: l.variant, quantity: l.quantity })),
    bundles: claims,
    subscribe: subbed.map((l) => ({ product: l.product, variant: l.variant ?? null, days: 30 })),
    customer: {
      userId: typeof order.customer === 'object' ? order.customer?.id : order.customer,
      email: order.customerEmail,
      phone: order.contact?.phone,
    },
    include,
  })
  const r = priced.result
  await splitDiscounts(payload, lines, stock, r, held)
  tagSets(lines, priced.claims, r.sets)
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0)
  const sumOf = (pick: (a: (typeof r.applied)[number]) => boolean) =>
    r.applied.filter(pick).reduce((s, a) => s + a.amount, 0)
  const volume = sumOf((a) => a.builtin === 'volume')
  const bundle = sumOf((a) => a.builtin === 'bundle')
  const discount = r.discountTotal - volume - bundle - sumOf((a) => a.builtin === 'subscription')
  const goods = Math.max(0, r.goods)
  const spent = (t.bonusSpent ?? 0) + (t.giftCard ?? 0)
  if (goods < spent)
    return {
      ok: false,
      message:
        'Сума товарів стала меншою за вже оплачене бонусами чи сертифікатом. Приберіть менше або скасуйте замовлення.',
    }
  const settings = await payload.findGlobal({
    slug: 'checkout-settings',
    depth: 0,
    overrideAccess: true,
  })
  const earned = order.customer
    ? bonusEarned(goods - (t.bonusSpent ?? 0), bonusSettingsOf(settings.bonuses))
    : 0
  const amount = goods - spent
  const warnings: string[] = []
  if ((t.bundleDiscount ?? 0) > 0 && !claims.length)
    warnings.push(
      'Знижка набору не перераховується (замовлення до 15.12.2026): товари рахуються окремо.',
    )
  else if ((t.bundleDiscount ?? 0) > bundle)
    warnings.push(
      bundle
        ? 'Набір складається не повністю — його знижка менша.'
        : 'Набір більше не складається — його знижку знято.',
    )
  // «Рахувати весь кошик» (lib/discounts/positions): goods taken away or new tiers since the order lower it
  const wasPositions = ((t.applied ?? []) as { id?: string; amount?: number }[])
    .filter((a) => a.id === 'positions')
    .reduce((s, a) => s + (a.amount ?? 0), 0)
  const positions = sumOf((a) => a.id === 'positions')
  if (wasPositions > positions)
    warnings.push(
      `Знижка за кількість стане меншою: ${formatUAH(positions)} замість ${formatUAH(wasPositions)}.`,
    )
  if (
    t.discountCode &&
    include &&
    !r.applied.some((a) => a.code || (a.id && a.id === `d${include.id}`))
  )
    warnings.push(`Промокод ${t.discountCode} на ці товари не діє.`)
  // Stock: the difference against what the order holds now
  const next = new Map<string, StockItem>()
  for (const s of stock) {
    const k = `${s.collection}/${s.id}`
    const cur = next.get(k)
    if (cur) cur.qty += s.qty
    else next.set(k, { ...s })
  }
  const delta: StockItem[] = []
  for (const k of new Set([...next.keys(), ...held.keys()])) {
    const [collection, id] = k.split('/') as [StockItem['collection'], string]
    const d = (next.get(k)?.qty ?? 0) - (held.get(k) ?? 0)
    if (d) delta.push({ collection, id: Number(id), qty: d })
  }
  // A card prepayment already taken can't be more than the new sum (the parcel's cash part would go negative)
  if ((order.payment?.prepaid ?? 0) > amount)
    return {
      ok: false as const,
      message:
        'Нова сума менша за внесену передоплату — так змінити не можна; зменшіть менше або оформіть повернення.',
    }
  // A card payment may be open on WayForPay for the old sum: it would not count (the managers get a «поверніть» alert)
  if (order.payment?.type === 'card' && amount !== (order.amount ?? 0))
    warnings.push(
      'Покупець платить карткою: якщо він зараз на сторінці оплати, платіж на стару суму не зарахується — попросіть оплатити ще раз за посиланням.',
    )
  return {
    ok: true,
    plan: {
      lines,
      subtotal,
      discountTotal: r.discountTotal,
      amount,
      difference: amount - (order.amount ?? 0),
      warnings,
    },
    stock: delta,
    earned,
    totals: {
      ...t,
      subtotal,
      volumeDiscount: volume,
      discountCode: r.applied.some((a) => a.code || (include && a.id === `d${include.id}`))
        ? (t.discountCode ?? '')
        : '',
      discount,
      bundleDiscount: bundle,
      bundleNote: bundle ? priced.bundleTitle : '',
      applied: r.applied,
      discountTotal: r.discountTotal,
      bonusEarned: earned,
    },
  }
}

/** The preview: new lines and sums, nothing changes. */
export async function planEdit(payload: Payload, order: Order, items: unknown) {
  const c = await compute(payload, order, items)
  return c.ok ? { ok: true as const, plan: c.plan } : c
}

/** The edit itself, in the stock queue: lines, sums, stock, bonuses to earn. */
export function applyEdit(payload: Payload, orderId: number, items: unknown, who: string) {
  return oneAtATime(async () => {
    const order = await payload.findByID({
      collection: 'orders',
      id: orderId,
      depth: 0,
      overrideAccess: true,
    })
    const c = await compute(payload, order, items)
    if (!c.ok) return c
    const note = `Зміна замовлення №${order.orderNumber}`
    const more = c.stock.filter((s) => s.qty > 0)
    const less = c.stock.filter((s) => s.qty < 0).map((s) => ({ ...s, qty: -s.qty }))
    if (more.length) await takeStock(payload, more, note)
    if (less.length) await putBackStock(payload, less, note)
    const lines = c.plan.lines
    const managerNote = [
      order.managerNote,
      `${new Date().toLocaleString('uk-UA', { timeZone: KYIV_TZ })} ${who}: змінено товари, сума ${(order.amount ?? 0) / 100} → ${c.plan.amount / 100} ₴`,
    ]
      .filter(Boolean)
      .join('\n')
    const updated = await payload.update({
      collection: 'orders',
      id: order.id,
      overrideAccess: true,
      context: { moneySkip: true, changeSource: { kind: 'admin', who } },
      data: {
        lines,
        items: lines
          .filter((l) => !l.gift)
          .map((l) => ({
            product: l.product,
            variant: l.variant ?? undefined,
            quantity: l.quantity,
          })),
        amount: c.plan.amount,
        // Bonuses / a certificate now cover all of it: nothing left to pay (as placeOrder does for such an order)
        ...(c.plan.amount === 0 && order.paymentStatus !== 'paid' ? { paymentStatus: 'paid' } : {}),
        totals: c.totals,
        managerNote,
      } as never,
    })
    // Bonuses to earn follow the new sum (still pending until «Отримане»)
    if (order.customer) {
      const pending = await payload.find({
        collection: 'bonus-entries',
        where: {
          and: [
            { orderNumber: { equals: order.orderNumber } },
            { kind: { equals: 'earned' } },
            { status: { equals: 'pending' } },
          ],
        },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
      const e = pending.docs[0]
      if (e && e.amount !== c.earned)
        await payload.update({
          collection: 'bonus-entries',
          id: e.id,
          overrideAccess: true,
          data: c.earned > 0 ? { amount: c.earned } : { status: 'void' },
        })
      // Nothing was to be earned before (too small a sum): the entry is made now
      if (!e && c.earned > 0)
        await payload.create({
          collection: 'bonus-entries',
          overrideAccess: true,
          data: {
            customer: (typeof order.customer === 'object' ? order.customer!.id : order.customer)!,
            orderNumber: order.orderNumber!,
            kind: 'earned',
            amount: c.earned,
            status: 'pending',
            note: `За замовлення №${order.orderNumber}`,
          },
        })
    }
    return { ok: true as const, order: updated, plan: c.plan }
  })
}
