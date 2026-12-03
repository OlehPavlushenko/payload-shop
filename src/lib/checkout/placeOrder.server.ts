// The order from the checkout page, made on the server (POST /next/checkout): checks the form (lib/checkout/
// options), prices every line again from the database (the browser's prices are never trusted), checks stock,
// takes off the buyer's «Збери свій набір» sets (lib/bundles, recounted from the builders' rules) and «Більше —
// вигідніше» (lib/quantityBreaks) on the units outside the sets, applies the promo code (lib/discount.server: active, dates,
// limit, once per customer) on what is left, then the buyer's bonuses (logged-in buyers, up to the settings' share,
// lib/bonuses) and a gift certificate (lib/giftCards.server: what is left on it, up to the sum) — «amount» is what is
// left to pay (0 → paid); decides free delivery
// (a branch or postomat from the CheckoutSettings threshold, or a free-shipping code; a courier is always paid), then
// creates the order with the next number (from 1001) and where the buyer came from (lib/attribution), takes the quantities off stock and counts the code's use.
// Also: orderByToken() for the thank-you page and payment routes, cardPayment() — the WayForPay form for an order.
// Uses the Payload Local API, lib/discount, lib/shipping, lib/checkout/wayforpay.server.
import type { Payload } from 'payload'

import type { Media, Order, Product, Variant } from '@/payload-types'
import { applyDiscount, normalizeCode } from '@/lib/discount'
import { findActiveDiscount, ruleOf, usedBy } from '@/lib/discount.server'
import { sourceOf } from '@/lib/attribution'
import { tiersFor, volumeDiscount } from '@/lib/quantityBreaks'
import { freeShippingKop, isFreeDelivery } from '@/lib/shipping'

import { CARRIERS, checkForm, deliveryLine, digits, formatPhone, methodFor, PAYMENTS, type CheckoutForm, type FormErrors } from './options'
import { paymentFields, WAYFORPAY_URL } from './wayforpay.server'
import { verifiedBuyerByEmail } from '@/lib/linkGuestOrders.server'
import { applyBundles, bundleNote, type BundleClaim } from '@/lib/bundles'
import { bundleDefs } from '@/lib/bundles.server'
import { bonusEarned, bonusMaxSpend, bonusSettingsOf } from '@/lib/bonuses'
import { bonusBalance, recordOrderBonuses } from '@/lib/bonuses.server'
import { spendGiftCard, usableGiftCard } from '@/lib/giftCards.server'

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
}

export type PlaceResult =
  | { ok: true; order: Order }
  | { ok: false; status: number; message: string; errors?: FormErrors }

const fail = (status: number, message: string, errors?: FormErrors): PlaceResult => ({ ok: false, status, message, errors })

const str = (v: unknown, max = 200) => String(v ?? '').trim().slice(0, max)

/** The form as sent, cut to known fields and sizes. */
function cleanForm(raw: Partial<CheckoutForm> | undefined): CheckoutForm {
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

export async function placeOrder(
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
  },
  userId?: number | null,
): Promise<PlaceResult> {
  const form = cleanForm(body.form)
  const errors = checkForm(form)
  if (Object.keys(errors).length) return fail(400, 'Перевірте виділені поля', errors)

  // ── Lines, priced from the database ──
  const wanted = (Array.isArray(body.items) ? body.items : [])
    .map((i) => ({ product: Number(i.product), variant: i.variant ? Number(i.variant) : null, quantity: Math.floor(Number(i.quantity)) }))
    .filter((i) => Number.isInteger(i.product) && i.quantity > 0 && i.quantity <= 99)
    .slice(0, 50)
  if (!wanted.length) return fail(400, 'Кошик порожній')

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
  const stock: { collection: 'products' | 'variants'; id: number; left: number }[] = []
  for (const w of wanted) {
    const p = products.docs.find((d) => d.id === w.product) as Product | undefined
    if (!p || p._status !== 'published') return fail(409, 'Один із товарів більше не продається. Оновіть кошик.')
    const v = w.variant ? (variants.docs.find((d) => d.id === w.variant) as Variant | undefined) : undefined
    if (p.enableVariants && (!v || idOf(v.product) !== p.id)) return fail(409, `Оберіть варіант для «${p.title}».`)
    const price = (v ? v.priceInUAH : p.priceInUAH) ?? 0
    if (price <= 0) return fail(409, `«${p.title}» зараз без ціни. Напишіть нам.`)
    const inventory = (v ? v.inventory : p.inventory) ?? 0
    const already = lines.filter((l) => l.product === p.id && l.variant === (v?.id ?? null)).reduce((s, l) => s + l.quantity, 0)
    if (inventory < already + w.quantity) {
      return fail(409, inventory > 0 ? `«${p.title}»: у наявності лише ${inventory} шт.` : `«${p.title}» закінчився.`)
    }
    stock.push({ collection: v ? 'variants' : 'products', id: v ? v.id : p.id, left: inventory - already - w.quantity })
    const media = (m: unknown) => (m && typeof m === 'object' ? (m as Media) : null)
    lines.push({
      product: p.id,
      variant: v?.id ?? null,
      title: p.title,
      options: (v?.options ?? []).map((o) => (typeof o === 'object' ? o.label : '')).filter(Boolean).join(' / '),
      slug: p.slug ?? '',
      image: media(p.gallery?.[0]?.image)?.url ?? null,
      price,
      quantity: w.quantity,
    })
  }
  const subtotal = lines.reduce((s, l) => s + l.price * l.quantity, 0)

  // «Збери свій набір»: the buyer's sets, recounted from the builders' rules (the browser only says which products)
  const claims: BundleClaim[] = (Array.isArray(body.bundles) ? body.bundles : [])
    .filter((c): c is BundleClaim => !!c && typeof (c as BundleClaim).slug === 'string' && Array.isArray((c as BundleClaim).products))
    .map((c) => ({ slug: c.slug.slice(0, 40), products: c.products.map(Number).filter(Number.isInteger).slice(0, 8) }))
    .slice(0, 10)
  const sets = claims.length
    ? applyBundles(await bundleDefs(payload), claims, lines.map((l) => ({ product: l.product, price: l.price, quantity: l.quantity })))
    : { discount: 0, groups: [], used: new Map<number, number>() }
  const bundle = sets.discount

  // «Більше — вигідніше»: per product by its total quantity outside the sets (lib/quantityBreaks)
  const settings = await payload.findGlobal({ slug: 'checkout-settings', depth: 0 })
  const inSets = new Map(sets.used)
  const volume = volumeDiscount(
    lines.map((l) => {
      const taken = Math.min(l.quantity, inSets.get(l.product) ?? 0)
      inSets.set(l.product, (inSets.get(l.product) ?? 0) - taken)
      return {
        product: l.product,
        price: l.price,
        quantity: l.quantity - taken,
        tiers: tiersFor(products.docs.find((d) => d.id === l.product) as Product, settings.volumeDefault).tiers,
      }
    }),
  )
  const goods = subtotal - bundle - volume

  // ── Promo code ──
  let discount = 0
  let freeByCode = false
  let codeUsed: { id: number; code: string; timesUsed: number } | null = null
  const code = body.code ? normalizeCode(body.code) : ''
  if (code) {
    const d = await findActiveDiscount(payload, code)
    if (!d) return fail(409, `Промокод ${code} уже не діє. Приберіть його або введіть інший.`)
    const r = applyDiscount(ruleOf(d), goods)
    if (!r.valid) return fail(409, r.message)
    // A personal code (the wheel's): only with the address it was given to
    if (d.onlyEmail && d.onlyEmail.trim().toLowerCase() !== (form.email ?? '').trim().toLowerCase()) {
      return fail(409, `Промокод ${code} виданий для іншої пошти. Вкажіть ту пошту, на яку крутили колесо.`)
    }
    if (d.oncePerCustomer && (await usedBy(payload, code, form.phone, form.email))) {
      return fail(409, `Промокод ${code} уже використано з цим телефоном або email.`)
    }
    discount = r.discount
    freeByCode = r.freeShipping
    codeUsed = { id: d.id, code: d.code, timesUsed: d.timesUsed ?? 0 }
  }
  const afterDiscounts = Math.max(0, goods - discount)

  // ── Bonuses (logged-in buyers): up to the settings' share of the goods after discounts, whole hryvnias ──
  const bonusRules = bonusSettingsOf(settings.bonuses)
  let bonusSpent = 0
  if (body.useBonus && userId && bonusRules.enabled) {
    const balance = await bonusBalance(payload, userId)
    bonusSpent = Math.min(Math.floor(balance / 100) * 100, bonusMaxSpend(afterDiscounts, bonusRules))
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
  const free = form.method !== 'courier' && (freeByCode || isFreeDelivery(goods, freeShippingKop(settings.freeShippingFrom), false))

  // ── The order (a unique number: on a clash with a parallel order, the next one) ──
  let order: Order | null = null
  // Not logged in, but the e-mail belongs to a verified buyer: the order joins their cabinet
  const owner = userId ? null : ((await verifiedBuyerByEmail(payload, form.email))?.id ?? null)
  for (let attempt = 0; attempt < 5 && !order; attempt++) {
    const orderNumber = (await nextNumber(payload)) + attempt
    try {
      order = await payload.create({
        collection: 'orders',
        overrideAccess: true,
        data: {
          orderNumber,
          items: lines.map((l) => ({ product: l.product, variant: l.variant ?? undefined, quantity: l.quantity })),
          customer: userId ?? owner ?? undefined,
          customerEmail: form.email || undefined,
          status: 'processing',
          amount: total,
          currency: 'UAH',
          // Nothing left to pay (bonuses / a certificate covered it): paid already
          paymentStatus: total === 0 ? 'paid' : form.payment === 'cod' ? 'cod' : 'pending',
          contact: { fullName: form.fullName, phone: form.phone, dontCall: form.dontCall, comment: form.comment },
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
          payment: { type: form.payment },
          totals: {
            subtotal,
            volumeDiscount: volume,
            discountCode: codeUsed?.code ?? '',
            discount,
            bundleDiscount: bundle,
            bundleNote: bundleNote(sets.groups),
            bonusSpent,
            bonusEarned: bonusEarn,
            giftCardCode: gift?.code ?? '',
            giftCard: gift?.use ?? 0,
          },
          source: sourceOf(body.attribution),
          lines,
        },
      })
    } catch (e) {
      if (!/unique|orderNumber|order_number/i.test(String((e as Error).message))) throw e
    }
  }
  if (!order) return fail(503, 'Не вдалося зберегти замовлення. Спробуйте ще раз.')

  // Stock and the code's use, after the order exists (an error here must not lose the order)
  for (const s of stock) {
    await payload
      .update({ collection: s.collection, id: s.id, data: { inventory: Math.max(0, s.left) }, overrideAccess: true })
      .catch((e) => payload.logger.error(`stock ${s.collection}/${s.id}: ${(e as Error).message}`))
  }
  if (codeUsed) {
    await payload
      .update({ collection: 'discounts', id: codeUsed.id, data: { timesUsed: codeUsed.timesUsed + 1 }, overrideAccess: true })
      .catch((e) => payload.logger.error(`discount use ${codeUsed.code}: ${(e as Error).message}`))
  }
  // Bonuses and certificate money, once the order exists (a cancellation gives them back: lib/orderMoney.server)
  if (userId && (bonusSpent || bonusEarn)) {
    await recordOrderBonuses(payload, userId, order.orderNumber!, bonusSpent, bonusEarn).catch((e) =>
      payload.logger.error(`bonuses №${order!.orderNumber}: ${(e as Error).message}`),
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
        data: { amount: total + gift.use - taken, totals: { ...order.totals, giftCard: taken }, paymentStatus: form.payment === 'cod' ? 'cod' : 'pending' },
      })
    }
  }
  return { ok: true, order }
}

/** An order by its number and the secret token from its link, or null. */
export async function orderByToken(payload: Payload, number: unknown, token: unknown): Promise<Order | null> {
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

/** The WayForPay form for an order (amounts in hryvnias). A new reference per attempt: WayForPay refuses one it has seen. */
export function cardPayment(order: Order, origin: string) {
  const lines = (order.lines ?? []) as OrderLine[]
  const total = (order.amount ?? 0) / 100
  const linesSum = lines.reduce((s, l) => s + l.price * l.quantity, 0)
  // With any discount, bonuses or a certificate the lines don't add up to the sum: one line for the whole order then
  const products = linesSum !== (order.amount ?? 0)
    ? [{ name: `Замовлення №${order.orderNumber}`, price: total, count: 1 }]
    : lines.map((l) => ({ name: (l.options ? `${l.title} (${l.options})` : l.title).slice(0, 120), price: l.price / 100, count: l.quantity }))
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
