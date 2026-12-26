// The order from the checkout page, made on the server (POST /next/checkout): checks the form (lib/checkout/
// options), prices every line again from the database (the browser's prices are never trusted), checks stock, then
// the discounts engine (lib/discounts/server → engine: automatic discounts, the entered code with all its checks,
// «Більше — вигідніше» and «Збери свій набір» as built-in product discounts, the best set for the buyer, a gift
// line at 1 ₴) and stores each line's split (lines[i].discounts, .total) plus the summary (totals.applied); then
// the buyer's bonuses (logged-in buyers, up to the settings' share, lib/bonuses) and a gift certificate
// (lib/giftCards.server: what is left on it, up to the sum) — «amount» is what is left to pay (0 → paid); free
// delivery comes from the engine (the shop's threshold or a free-shipping discount, after discounts; a courier is
// always paid); creates the order with the next number (from 1001) and where the buyer came from (lib/attribution),
// takes the quantities (and the gift) off stock and counts each discount's use. A set made a gift (claim.gift) puts
// its packaging and card text in contact.giftNote (the packaging itself is an ordinary line).
// Orders are placed ONE AT A TIME (lib/stock.server's process-wide queue: the shop is a single Node process), so the stock check,
// bonuses, a certificate's balance and discount limits can't be spent twice by two buyers at the same moment;
// stock and uses are taken off what is in the database at that moment (not an earlier copy).
// A manager's order from the admin passes `staff` (channel, already confirmed, who): same prices, stock and discounts.
// Lines and stock: lib/checkout/orderLines(.server); the form, the number and discount uses: orderCreate.server;
// paying and the thank-you page: orderPay.server. Uses the Payload Local API, lib/discounts, lib/bonuses, giftCards.
import type { Payload } from 'payload'

import type { Order } from '@/payload-types'
import { sourceOf, type Channel } from '@/lib/attribution'
import { priceCartOnServer } from '@/lib/discounts/server'
import { bundleDefs } from '@/lib/bundles.server'
import { cartLinesIn } from './lines'
import { checkForm, deliveryLine, type CheckoutForm, type FormErrors } from './options'
import { cardReady } from './wayforpay.server'
import { codCheck } from './codGuard.server'
import { verifiedBuyerByEmail } from '@/lib/linkGuestOrders.server'
import { bonusEarned, bonusMaxSpend, bonusSettingsOf } from '@/lib/bonuses'
import { bonusBalance, recordOrderBonuses } from '@/lib/bonuses.server'
import { spendGiftCard, usableGiftCard } from '@/lib/giftCards.server'
import { oneAtATime, takeStock } from '@/lib/stock.server'
import { cleanSubs, subKey, subRulesOf, type SubPick } from '@/lib/subscriptions'
import { formatUAH } from '@/lib/currency'
import { giftNoteOf, tagSets, type OrderItemInput } from './orderLines'
import { linesFromDb, splitDiscounts } from './orderLines.server'
import { cleanForm, countUses, createWithNumber } from './orderCreate.server'

export type PlaceResult =
  /** `subscribed`: the lines the buyer subscribed to (app «subscriptions»), for the route to start the subscriptions */
  | { ok: true; order: Order; subscribed?: SubPick[] }
  | { ok: false; status: number; message: string; errors?: FormErrors }

const fail = (status: number, message: string, errors?: FormErrors): PlaceResult => ({
  ok: false,
  status,
  message,
  errors,
})

/** How a manager's order differs: where the buyer wrote from, whether it's already agreed, who took it. */
export type StaffOrder = { channel: Channel; confirmed: boolean; by: string }
/** A subscription's next delivery (lib/subscriptions.server renew): which one, its number, agreed already (cash on delivery). */
export type RenewalOrder = { ref: number; seq: number; confirmed: boolean }

/** Places the order (one at a time, in the same queue as cancellations and refunds: lib/stock.server). */
export function placeOrder(...args: Parameters<typeof placeOrderNow>): Promise<PlaceResult> {
  return oneAtATime(() => placeOrderNow(...args))
}

async function placeOrderNow(
  payload: Payload,
  body: {
    form?: Partial<CheckoutForm>
    items?: OrderItemInput[]
    code?: string | null
    attribution?: unknown
    bundles?: unknown
    /** Pay part with the buyer's bonuses (logged in only). */
    useBonus?: boolean
    /** A gift certificate's code. */
    giftCode?: string | null
    /** Lines the buyer subscribes to (lib/subscriptions SubPick[]), and the ticked consent. */
    subscribe?: unknown
    subscribeConsent?: unknown
    /** The goods total (kopecks) the checkout showed when the buyer pressed the button. */
    expectedGoods?: unknown
  },
  userId?: number | null,
  /** An order a manager takes in the admin (phone, Instagram, Viber…; collections/Orders/endpoints/manual). Never
   * from the request body: the public checkout can't set it. */
  staff?: StaffOrder,
  /** A subscription's delivery the buyer confirmed (never from the request body). */
  renewal?: RenewalOrder,
): Promise<PlaceResult> {
  const form = cleanForm(body.form)
  const errors = checkForm(form)
  // A manager may know only the first name
  if (staff && form.fullName && errors.fullName) delete errors.fullName
  if (Object.keys(errors).length) return fail(400, 'Перевірте виділені поля', errors)

  // ── Lines, priced from the database ──
  const wanted = cartLinesIn(body.items)
  if (!wanted.length) return fail(400, 'Кошик порожній')

  const built = await linesFromDb(payload, wanted)
  if (!built.ok) return fail(built.status, built.message)
  const { lines, stock } = built

  // ── Discounts (lib/discounts): the engine on these lines, with the buyer's contacts known ──
  const settings = await payload.findGlobal({
    slug: 'checkout-settings',
    overrideAccess: true,
    depth: 0,
  })
  const priced = await priceCartOnServer(payload, {
    items: lines.map((l) => ({ product: l.product, variant: l.variant, quantity: l.quantity })),
    code: body.code,
    bundles: body.bundles,
    subscribe: body.subscribe,
    customer: { userId, email: form.email, phone: form.phone },
    strict: true,
  })
  // A code that doesn't work stops the order (the buyer sees why); one that lost to a better discount doesn't
  if (priced.code && !priced.code.ok && !priced.code.info)
    return fail(409, `${priced.code.message} Приберіть код або введіть інший.`)
  const r = priced.result
  // The total went UP since the page priced it (a price changed, a discount ended): the buyer confirms the new sum
  // first. A lower total goes through; managers' and renewal orders don't send it.
  const expected =
    typeof body.expectedGoods === 'number' && Number.isFinite(body.expectedGoods)
      ? body.expectedGoods
      : null
  if (expected !== null && r.goods > expected)
    return fail(
      409,
      `Сума змінилась: тепер ${formatUAH(r.goods)} замість ${formatUAH(expected)} — ціна або знижка оновилась. Перевірте замовлення й натисніть ще раз.`,
    )
  // «Підписка»: the lines that got it (a product that doesn't allow it is simply bought once); a new subscription needs
  // the ticked consent and a card or cash on delivery (as the shop allows)
  const subscribed =
    !renewal && !staff
      ? cleanSubs(body.subscribe).filter((x) =>
          priced.subscribed.includes(subKey(x.product, x.variant)),
        )
      : []
  if (subscribed.length) {
    const rules = subRulesOf(settings.subscriptions)
    if (body.subscribeConsent !== true)
      return fail(400, 'Підтвердіть умови підписки — галочка над кнопкою замовлення.')
    if (form.payment === 'bank' || (form.payment === 'cod' && !rules.cod))
      return fail(
        400,
        rules.cod
          ? 'Підписку можна оплачувати карткою або при отриманні.'
          : 'Підписку можна оплачувати лише карткою.',
        { payment: 'Оберіть інший спосіб оплати' },
      )
  }
  // Each line with its split; a gift line after them (sold at 1 ₴, taken off stock too)
  await splitDiscounts(payload, lines, stock, r)
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0)
  const sumOf = (pick: (a: (typeof r.applied)[number]) => boolean) =>
    r.applied.filter(pick).reduce((s, a) => s + a.amount, 0)
  const volume = sumOf((a) => a.builtin === 'volume')
  const bundle = sumOf((a) => a.builtin === 'bundle')
  const subscription = sumOf((a) => a.builtin === 'subscription')
  const discount = r.discountTotal - volume - bundle - subscription
  const codeApplied = r.applied.find((a) => a.code)?.code ?? ''
  const afterDiscounts = Math.max(0, r.goods)

  // ── Bonuses (logged-in buyers): up to the settings' share of the goods after discounts, whole hryvnias ──
  const bonusRules = bonusSettingsOf(settings.bonuses)
  let bonusSpent = 0
  if (body.useBonus && userId && bonusRules.enabled) {
    const balance = await bonusBalance(payload, userId)
    bonusSpent = Math.min(
      Math.floor(balance / 100) * 100,
      bonusMaxSpend(afterDiscounts, bonusRules, priced.bonusRoom),
    )
  }
  const afterBonus = afterDiscounts - bonusSpent
  // Earned on what is paid for goods (certificate money included), whole hryvnias; logged-in buyers only
  const bonusEarn = userId ? bonusEarned(afterBonus, bonusRules) : 0

  // ── A gift certificate: what is left on it, up to the sum ──
  let gift: { id: number; code: string; use: number } | null = null
  const giftCode = typeof body.giftCode === 'string' ? body.giftCode.trim() : ''
  if (giftCode) {
    const g = await usableGiftCard(payload, giftCode)
    if (!g.ok) return fail(409, g.message)
    gift = { id: g.card.id, code: g.card.code, use: Math.min(g.card.balance ?? 0, afterBonus) }
  }
  const total = afterBonus - (gift?.use ?? 0)
  // ── Cash on delivery guardrails (lib/checkout/codGuard): the limit and refusals stop the public checkout, a
  // prepayment by card may be asked; the risk notes go on every cash order (a manager's order too) ──
  // No WayForPay keys on a live shop: no card order (it couldn't be paid)
  if (form.payment === 'card' && total > 0 && !cardReady())
    return fail(
      409,
      'Оплата карткою зараз недоступна. Оберіть оплату при отриманні або переказом.',
      { payment: 'Оберіть інший спосіб оплати' },
    )
  const cod =
    form.payment === 'cod' && total > 0
      ? await codCheck(payload, settings, form.phone, total)
      : null
  const guarded = !staff && !renewal
  if (cod && guarded && !cod.allowed)
    return fail(409, cod.reason ?? 'Накладений платіж недоступний.', {
      payment: 'Оберіть інший спосіб оплати',
    })
  const prepay = cod && guarded ? cod.prepay : 0
  const codStatus = prepay ? 'pending' : 'cod'
  // «Зробити подарунком» sets: the set, its packaging and the card, for the manager
  const builders = priced.claims.some((c) => c.gift) ? await bundleDefs(payload) : []
  const giftNote = giftNoteOf(lines, priced.claims, r.sets, builders)
  tagSets(lines, priced.claims, r.sets)
  const free = form.method !== 'courier' && r.freeShipping

  // ── The order (a unique number: on a clash with a parallel order, the next one) ──
  // Not logged in, but the e-mail belongs to a verified buyer: the order joins their cabinet
  const owner = userId ? null : ((await verifiedBuyerByEmail(payload, form.email))?.id ?? null)
  let order: Order | null = await createWithNumber(payload, (orderNumber) => ({
    orderNumber,
    items: lines.map((l) => ({
      product: l.product,
      variant: l.variant ?? undefined,
      quantity: l.quantity,
    })),
    customer: userId ?? owner ?? undefined,
    customerEmail: form.email || undefined,
    status: staff?.confirmed || renewal?.confirmed ? 'confirmed' : 'processing',
    amount: total,
    currency: 'UAH',
    // Nothing left to pay (bonuses / a certificate covered it): paid already
    paymentStatus: total === 0 ? 'paid' : form.payment === 'cod' ? codStatus : 'pending',
    contact: {
      fullName: form.fullName,
      phone: form.phone,
      dontCall: form.dontCall,
      comment: form.comment,
      giftNote,
    },
    delivery: {
      carrier: form.carrier,
      method: form.method,
      summary: deliveryLine(form),
      city: form.city,
      cityRef: form.cityRef,
      point: form.method === 'courier' ? '' : form.carrier === 'ukrposhta' ? form.zip : form.point,
      pointRef: form.method === 'courier' ? '' : form.pointRef,
      street: form.method === 'courier' ? form.street : '',
      house: form.method === 'courier' ? form.house : '',
      apartment: form.method === 'courier' ? form.apartment : '',
      zip: form.carrier === 'ukrposhta' ? form.zip : '',
      free,
    },
    payment: {
      type: form.payment,
      ...(prepay ? { prepay } : {}),
      ...(cod?.risk.length ? { risk: cod.risk.join(' · ') } : {}),
    },
    totals: {
      subtotal,
      volumeDiscount: volume,
      discountCode: codeApplied,
      discount,
      bundleDiscount: bundle,
      bundleNote: bundle ? priced.bundleTitle : '',
      applied: r.applied,
      discountTotal: r.discountTotal,
      bonusSpent,
      bonusEarned: bonusEarn,
      giftCardCode: gift?.code ?? '',
      giftCard: gift?.use ?? 0,
    },
    source: staff
      ? {
          channel: staff.channel,
          firstChannel: staff.channel,
          utmSource: 'manager',
          utmMedium: staff.by,
        }
      : renewal
        ? {
            channel: 'subscription',
            firstChannel: 'subscription',
            utmSource: 'subscription',
            utmMedium: `№${renewal.ref}`,
          }
        : sourceOf(body.attribution),
    ...(renewal ? { subscription: { ref: renewal.ref, seq: renewal.seq } } : {}),
    lines,
  }))
  if (!order) return fail(503, 'Не вдалося зберегти замовлення. Спробуйте ще раз.')

  // Stock and the code's use, after the order exists (an error here must not lose the order)
  // Each product / variant once, taken off what is stored now (an admin's edit meanwhile stays); low → Telegram
  await takeStock(payload, stock, `Замовлення №${order.orderNumber}`)
  await countUses(payload, priced, order.orderNumber!)
  // Bonuses and certificate money, once the order exists (a cancellation gives them back: lib/orderMoney.server)
  if (userId && (bonusSpent || bonusEarn)) {
    await recordOrderBonuses(payload, userId, order.orderNumber!, bonusSpent, bonusEarn).catch(
      (e) => payload.logger.error(`bonuses №${order!.orderNumber}: ${(e as Error).message}`),
    )
  }
  if (gift?.use) {
    const taken = await spendGiftCard(payload, gift.id, order.orderNumber!, gift.use)
    // Someone else used the money a moment ago: the order asks for the difference
    if (taken < gift.use) {
      order = await payload.update({
        collection: 'orders',
        id: order.id,
        overrideAccess: true,
        context: { moneySkip: true },
        data: {
          amount: total + gift.use - taken,
          totals: { ...order.totals, giftCard: taken },
          paymentStatus: form.payment === 'cod' ? codStatus : 'pending',
        },
      })
    }
  }
  return { ok: true, order, ...(subscribed.length ? { subscribed } : {}) }
}
