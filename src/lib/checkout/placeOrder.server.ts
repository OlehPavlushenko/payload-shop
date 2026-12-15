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
// Also: orderByToken() for the thank-you page and payment routes, cardPayment() — the WayForPay form for an order.
// Uses the Payload Local API, lib/discounts, lib/checkout/wayforpay.server.
import type { Payload, RequiredDataFromCollectionSlug } from 'payload'

import type { Media, Order, Product, Variant } from '@/payload-types'
import { sourceOf, type Channel } from '@/lib/attribution'
import type { LineDiscount } from '@/lib/discounts/engine'
import { priceCartOnServer } from '@/lib/discounts/server'
import { bundleDefs } from '@/lib/bundles.server'
import type { BundleClaim } from '@/lib/bundles'
import { cartLinesIn, giftInfo } from './lines'

import { digits, formatPhone } from '@/lib/phone'
import {
  CARRIERS,
  checkForm,
  deliveryLine,
  methodFor,
  PAYMENTS,
  type CheckoutForm,
  type FormErrors,
} from './options'
import { cardReady, paymentFields, WAYFORPAY_URL } from './wayforpay.server'
import { codCheck } from './codGuard.server'
import { verifiedBuyerByEmail } from '@/lib/linkGuestOrders.server'
import { bonusEarned, bonusMaxSpend, bonusSettingsOf } from '@/lib/bonuses'
import { bonusBalance, recordOrderBonuses } from '@/lib/bonuses.server'
import { spendGiftCard, usableGiftCard } from '@/lib/giftCards.server'
import { oneAtATime, takeStock } from '@/lib/stock.server'
import { cleanSubs, subKey, subRulesOf, type SubPick } from '@/lib/subscriptions'
import { formatUAH } from '@/lib/currency'
import type { LineSet } from '@/lib/orders/composition'

export type OrderItemInput = { product: number; variant?: number | null; quantity: number }

export type OrderLine = {
  product: number
  variant: number | null
  title: string
  options: string
  slug: string
  image: string | null
  price: number
  quantity: number
  /** The discounts on this line (lib/discounts/engine), kopecks. */
  discounts?: LineDiscount[]
  /** price × quantity − the discounts: what the line is worth (refunds and receipts read this). */
  total?: number
  /** A gift from a «Подарунок» discount (sold at 1 ₴). */
  gift?: boolean
  /** The «Збери свій набір» / «Купують разом» set this line is in, a gift set's packaging (wrap) and card
   * (lib/orders/composition reads it to draw the set as one card). */
  set?: LineSet
}

export type StockLine = { collection: 'products' | 'variants'; id: number; qty: number }
const stockKey = (collection: StockLine['collection'], id: number) => `${collection}/${id}`

/** What an order holds now, per product / variant (an edit may reuse those pieces: they are already off stock). */
export function heldBy(order: Pick<Order, 'lines'>): Map<string, number> {
  const held = new Map<string, number>()
  for (const l of (order.lines ?? []) as OrderLine[]) {
    const k = stockKey(l.variant ? 'variants' : 'products', (l.variant ?? l.product) as number)
    held.set(k, (held.get(k) ?? 0) + l.quantity)
  }
  return held
}

/**
 * The wanted items as order lines priced from the database, each checked against stock (plus `held`: pieces an
 * edited order already holds), and what to take off stock. Shared by the checkout and the order edit.
 */
export async function linesFromDb(
  payload: Payload,
  wanted: OrderItemInput[],
  held: Map<string, number> = new Map(),
): Promise<
  | { ok: true; lines: OrderLine[]; stock: StockLine[] }
  | { ok: false; status: number; message: string }
> {
  const fail = (status: number, message: string) => ({ ok: false as const, status, message })
  const products = await payload.find({
    collection: 'products',
    where: { id: { in: [...new Set(wanted.map((i) => i.product))] } },
    limit: 100,
    depth: 1,
    overrideAccess: true,
    draft: false,
  })
  const variantIds = wanted.map((i) => i.variant).filter((v): v is number => !!v)
  const variants = variantIds.length
    ? await payload.find({
        collection: 'variants',
        where: { id: { in: [...new Set(variantIds)] } },
        limit: 100,
        depth: 1,
        overrideAccess: true,
        draft: false,
      })
    : { docs: [] as Variant[] }

  const lines: OrderLine[] = []
  // What to take off stock: quantities, taken off the stored inventory once the order exists
  const stock: StockLine[] = []
  for (const w of wanted) {
    const p = products.docs.find((d) => d.id === w.product) as Product | undefined
    if (!p || p._status !== 'published')
      return fail(409, 'Один із товарів більше не продається. Оновіть кошик.')
    const v = w.variant
      ? (variants.docs.find((d) => d.id === w.variant) as Variant | undefined)
      : undefined
    if (p.enableVariants && (!v || idOf(v.product) !== p.id))
      return fail(409, `Оберіть варіант для «${p.title}».`)
    // A variant only of this product, and only when it has variants: never another product's (cheaper) price
    if (w.variant && (!p.enableVariants || !v || idOf(v.product) !== p.id))
      return fail(409, 'Кошик змінився. Оновіть сторінку.')
    const price = (v ? v.priceInUAH : p.priceInUAH) ?? 0
    if (price <= 0) return fail(409, `«${p.title}» зараз без ціни. Напишіть нам.`)
    const inventory =
      ((v ? v.inventory : p.inventory) ?? 0) +
      (held.get(stockKey(v ? 'variants' : 'products', v ? v.id : p.id)) ?? 0)
    const already = lines
      .filter((l) => l.product === p.id && l.variant === (v?.id ?? null))
      .reduce((s, l) => s + l.quantity, 0)
    if (inventory < already + w.quantity) {
      return fail(
        409,
        inventory > 0
          ? `«${p.title}»: у наявності лише ${inventory} шт.`
          : `«${p.title}» закінчився.`,
      )
    }
    stock.push({ collection: v ? 'variants' : 'products', id: v ? v.id : p.id, qty: w.quantity })
    const media = (m: unknown) => (m && typeof m === 'object' ? (m as Media) : null)
    lines.push({
      product: p.id,
      variant: v?.id ?? null,
      title: p.title,
      options: (v?.options ?? [])
        .map((o) => (typeof o === 'object' ? o.label : ''))
        .filter(Boolean)
        .join(' / '),
      slug: p.slug ?? '',
      image: media(p.gallery?.[0]?.image)?.url ?? null,
      price,
      quantity: w.quantity,
    })
  }

  return { ok: true, lines, stock }
}

type Priced = Awaited<ReturnType<typeof priceCartOnServer>>['result']

/** Each set's claim on its first line (editOrder prices the set again from it); a gift set's packaging line and
 * card text join its set (lib/orders/composition draws them in the set's card). */
export function tagSets(lines: OrderLine[], claims: BundleClaim[]) {
  claims.forEach((c, k) => {
    const first = lines.find((l) => l.set?.key === k && !l.set.wrap)
    if (!first?.set) return
    first.set.claim = {
      slug: c.slug,
      products: c.products,
      ...(c.variants ? { variants: c.variants } : {}),
    }
    if (!c.gift) return
    const wrapLine = c.gift.wrap
      ? lines.find((l) => l.product === c.gift!.wrap && !l.gift && !l.set)
      : undefined
    if (wrapLine) wrapLine.set = { key: k, title: first.set.title, wrap: true }
    if (c.gift.card) first.set.card = c.gift.card
  })
}

/** The engine's split onto the lines (discounts, total); a gift line appended, onto stock while one is left. */
export async function splitDiscounts(
  payload: Payload,
  lines: OrderLine[],
  stock: StockLine[],
  r: Priced,
  held: Map<string, number> = new Map(),
) {
  r.lines.forEach((rl, k) => {
    if (rl.gift) {
      lines.push({
        product: rl.product,
        variant: rl.variant,
        title: rl.title ?? 'Подарунок',
        options: rl.options ?? '',
        slug: '',
        image: null,
        price: rl.price,
        quantity: 1,
        gift: true,
        discounts: rl.discounts,
        total: rl.total,
      })
      return
    }
    lines[k].discounts = rl.discounts
    lines[k].total = rl.total
  })
  // Which set each line is in (the engine's sets; index = the line's place before the gifts)
  for (const set of r.sets ?? []) {
    for (const { index } of set.lines)
      if (lines[index] && !lines[index].gift)
        lines[index].set = { key: set.claim, title: set.title, percent: set.percent }
  }
  for (const g of r.lines.filter((l) => l.gift)) {
    // The gift's link and photo for the order page and e-mails
    const gp = await giftInfo(payload, g.product)
    const gl = lines.find((l) => l.gift && l.product === g.product)
    if (gp && gl) {
      gl.slug = gp.slug
      gl.image = gp.image
    }
    const coll = g.variant ? 'variants' : 'products'
    const doc = (await payload
      .findByID({
        collection: coll,
        id: (g.variant ?? g.product) as number,
        depth: 0,
        overrideAccess: true,
      })
      .catch(() => null)) as { inventory?: number | null } | null
    const taken = stock
      .filter((s) => s.collection === coll && s.id === (g.variant ?? g.product))
      .reduce((n, s) => n + s.qty, 0)
    if (
      (doc?.inventory ?? 0) +
        (held.get(stockKey(coll, (g.variant ?? g.product) as number)) ?? 0) -
        taken -
        1 >=
      0
    )
      stock.push({ collection: coll, id: (g.variant ?? g.product) as number, qty: 1 })
  }
}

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

const str = (v: unknown, max = 200) =>
  String(v ?? '')
    .trim()
    .slice(0, max)

/** The form as sent, cut to known fields and sizes. */
export function cleanForm(raw: Partial<CheckoutForm> | undefined): CheckoutForm {
  const r = raw ?? {}
  const carrier = (r.carrier && r.carrier in CARRIERS ? r.carrier : 'np') as CheckoutForm['carrier']
  return {
    fullName: str(r.fullName, 120).replace(/\s+/g, ' '),
    email: str(r.email, 160).toLowerCase(),
    phone: formatPhone(str(r.phone, 40)),
    dontCall: !!r.dontCall,
    subscribe: !!r.subscribe,
    carrier,
    method: methodFor(carrier, (r.method ?? 'warehouse') as CheckoutForm['method']),
    city: str(r.city, 160),
    cityRef: str(r.cityRef, 64),
    point: str(r.point, 240),
    pointRef: str(r.pointRef, 64),
    zip: str(r.zip, 5),
    street: str(r.street, 160),
    house: str(r.house, 20),
    apartment: str(r.apartment, 20),
    payment: (r.payment && r.payment in PAYMENTS ? r.payment : 'card') as CheckoutForm['payment'],
    comment: str(r.comment, 1000),
  }
}

const idOf = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number))

export async function nextNumber(payload: Payload) {
  const { docs } = await payload.find({
    collection: 'orders',
    sort: '-orderNumber',
    limit: 1,
    depth: 0,
    overrideAccess: true,
    select: { orderNumber: true },
  })
  return Math.max(1000, docs[0]?.orderNumber ?? 1000) + 1
}

/** Creates an order under the next free number; on a clash with a parallel order the next one (5 tries).
 * null when every try clashed; other errors are thrown. */
export async function createWithNumber(
  payload: Payload,
  data: (orderNumber: number) => RequiredDataFromCollectionSlug<'orders'>,
) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const orderNumber = (await nextNumber(payload)) + attempt
    try {
      return await payload.create({
        collection: 'orders',
        overrideAccess: true,
        data: data(orderNumber),
      })
    } catch (e) {
      if (!/unique|orderNumber|order_number/i.test(String((e as Error).message))) throw e
    }
  }
  return null
}

/** Places the order (one at a time, in the same queue as cancellations and refunds: lib/stock.server). */
/** How a manager's order differs: where the buyer wrote from, whether it's already agreed, who took it. */
export type StaffOrder = { channel: Channel; confirmed: boolean; by: string }
/** A subscription's next delivery (lib/subscriptions.server renew): which one, its number, agreed already (cash on delivery). */
export type RenewalOrder = { ref: number; seq: number; confirmed: boolean }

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
      bonusMaxSpend(afterDiscounts, bonusRules),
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
  // «Зробити подарунком» sets: the set, its packaging (a line of this order) and the card, for the manager — also
  // a set that fell short of its discount (still a gift); its name from the builder
  const builders = priced.claims.some((c) => c.gift) ? await bundleDefs(payload) : []
  const giftNote = priced.claims
    .map((c, k) => {
      const g = c.gift
      if (!g) return ''
      const title =
        r.sets.find((s) => s.claim === k)?.title ??
        builders.find((b) => b.slug === c.slug)?.title ??
        'Набір'
      const wrapLine = g.wrap ? lines.find((l) => l.product === g.wrap && !l.gift) : undefined
      return [
        `🎁 ${title}`,
        wrapLine ? `пакування: ${wrapLine.title}` : 'без пакування',
        g.card ? `листівка: «${g.card}»` : 'без листівки',
      ].join('\n')
    })
    .filter(Boolean)
    .join('\n\n')
  tagSets(lines, priced.claims)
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
  // A generated one-off code: its use and the order
  if (priced.uniqueCode) {
    const c = await payload
      .findByID({
        collection: 'discount-codes',
        id: priced.uniqueCode,
        depth: 0,
        overrideAccess: true,
      })
      .catch(() => null)
    if (c)
      await payload
        .update({
          collection: 'discount-codes',
          id: c.id,
          data: {
            timesUsed: (c.timesUsed ?? 0) + 1,
            lastOrder: order.orderNumber,
            usedAt: new Date().toISOString(),
          },
          overrideAccess: true,
        })
        .catch((e) => payload.logger.error(`discount code use ${c.code}: ${(e as Error).message}`))
  }
  // Each discount document that applied counts one use
  for (const id of priced.used) {
    const d = await payload
      .findByID({ collection: 'discounts', id, depth: 0, overrideAccess: true })
      .catch(() => null)
    if (d)
      await payload
        .update({
          collection: 'discounts',
          id,
          data: { timesUsed: (d.timesUsed ?? 0) + 1 },
          overrideAccess: true,
        })
        .catch((e) => payload.logger.error(`discount use ${d.code}: ${(e as Error).message}`))
  }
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
