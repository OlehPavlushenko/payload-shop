// A manager takes an order in the admin («Нове замовлення», components/admin/NewOrder): a buyer who phoned or wrote
// in Instagram / Viber / Telegram. Staff with the «orders» job:
//   GET  /api/orders/manual/products?q=   → products to add: title, photo, price, stock, variants (published only)
//   GET  /api/orders/manual/buyer?phone=  → the buyer's last order: name, e-mail, delivery (to fill the form)
//   POST /api/orders/manual/preview { items, code?, phone?, email? } → the lines priced with the shop's discounts
//   POST /api/orders/manual/create  { form, items, code?, channel, confirmed } → { id, number, link }
// The order is made by the checkout's own placeOrder (prices from the database, stock, discounts, one at a time)
// with `staff` set; the buyer gets the «прийнято» e-mail if they gave an address, and the link to the order page
// (payment by card, tracking) is returned for the manager to send. Uses the Payload Local API,
// lib/checkout (placeOrder.server, drafts.server), lib/discounts/server, lib/emails.server.
import type { Endpoint, Where } from 'payload'

import { can } from '@/access/roles'
import { fail, jsonBody } from '@/lib/api.server'
import { CHANNELS, MANUAL_CHANNELS, type Channel } from '@/lib/attribution'
import { markOrdered, siteUrl } from '@/lib/checkout/drafts.server'
import { digits, formatPhone } from '@/lib/phone'
import { type CheckoutForm } from '@/lib/checkout/options'
import { placeOrder } from '@/lib/checkout/placeOrder.server'
import { thankYouPath } from '@/lib/checkout/orderPay.server'
import type { OrderItemInput } from '@/lib/checkout/orderLines'
import { priceCartOnServer } from '@/lib/discounts/server'
import { orderPlaced } from '@/lib/emails.server'
import type { Media, Variant } from '@/payload-types'
import { smsOrderPlaced } from '@/lib/smsOrders.server'

const deny = () => fail('Немає доступу до замовлень', 403)
const itemsOf = (v: unknown): (OrderItemInput & { variant: number | null })[] =>
  (Array.isArray(v) ? v : [])
    .map((i) => ({
      product: Number((i as OrderItemInput)?.product),
      variant: (i as OrderItemInput)?.variant ? Number((i as OrderItemInput).variant) : null,
      quantity: Math.min(99, Math.max(1, Math.round(Number((i as OrderItemInput)?.quantity) || 1))),
    }))
    .filter((i) => Number.isInteger(i.product) && i.product > 0)
    .slice(0, 50)

const products: Endpoint = {
  path: '/manual/products',
  method: 'get',
  handler: async (req) => {
    if (!can(req.user, 'orders')) return deny()
    const q = (new URL(req.url ?? '', 'http://x').searchParams.get('q') ?? '').trim().slice(0, 80)
    // SQLite's LIKE ignores case for Latin letters only: «хлор» must find «Хлорофіл» too
    const low = q.toLowerCase()
    const forms = [
      ...new Set([q, low, low.charAt(0).toUpperCase() + low.slice(1), q.toUpperCase()]),
    ]
    const match = forms.flatMap((f): Where[] => [{ title: { like: f } }, { sku: { like: f } }])
    const where: Where = {
      and: [{ _status: { equals: 'published' } }, ...(q ? [{ or: match }] : [])],
    }
    const { docs } = await req.payload.find({
      collection: 'products',
      where,
      sort: q ? 'title' : '-updatedAt',
      limit: 12,
      depth: 1,
      draft: false,
      overrideAccess: true,
      select: {
        title: true,
        priceInUAH: true,
        inventory: true,
        enableVariants: true,
        gallery: true,
        sku: true,
      },
    })
    const withVariants = docs.filter((d) => d.enableVariants).map((d) => d.id)
    const { docs: variants } = withVariants.length
      ? await req.payload.find({
          collection: 'variants',
          where: { and: [{ product: { in: withVariants } }, { _status: { equals: 'published' } }] },
          pagination: false,
          depth: 1,
          draft: false,
          overrideAccess: true,
        })
      : { docs: [] as Variant[] }
    const photo = (g: unknown) => {
      const m = Array.isArray(g) ? (g[0] as { image?: unknown })?.image : null
      return m && typeof m === 'object' ? ((m as Media).url ?? null) : null
    }
    return Response.json({
      products: docs.map((d) => ({
        id: d.id,
        title: d.title,
        sku: d.sku ?? '',
        price: d.priceInUAH ?? 0,
        inventory: d.inventory ?? 0,
        image: photo(d.gallery),
        variants: d.enableVariants
          ? variants
              .filter((v) => (typeof v.product === 'object' ? v.product.id : v.product) === d.id)
              .map((v) => ({
                id: v.id,
                label:
                  (v.options ?? [])
                    .map((o) => (typeof o === 'object' ? o.label : ''))
                    .filter(Boolean)
                    .join(' / ') ||
                  v.title ||
                  `#${v.id}`,
                price: v.priceInUAH ?? 0,
                inventory: v.inventory ?? 0,
              }))
          : [],
      })),
    })
  },
}

const buyer: Endpoint = {
  path: '/manual/buyer',
  method: 'get',
  handler: async (req) => {
    if (!can(req.user, 'orders')) return deny()
    const phone = formatPhone(new URL(req.url ?? '', 'http://x').searchParams.get('phone') ?? '')
    if (digits(phone).length !== 12) return Response.json({ found: false })
    const { docs } = await req.payload.find({
      collection: 'orders',
      where: { 'contact.phone': { equals: phone } },
      sort: '-createdAt',
      limit: 1,
      depth: 0,
      overrideAccess: true,
      select: {
        contact: true,
        customerEmail: true,
        delivery: true,
        orderNumber: true,
        createdAt: true,
      },
    })
    const o = docs[0]
    if (!o) return Response.json({ found: false })
    const { count } = await req.payload
      .count({
        collection: 'orders',
        where: { 'contact.phone': { equals: phone } },
        overrideAccess: true,
      })
      .then((r) => ({ count: r.totalDocs }))
    return Response.json({
      found: true,
      orders: count,
      lastNumber: o.orderNumber,
      fullName: o.contact?.fullName ?? '',
      email: o.customerEmail ?? '',
      delivery: o.delivery ?? null,
    })
  },
}

const preview: Endpoint = {
  path: '/manual/preview',
  method: 'post',
  handler: async (req) => {
    if (!can(req.user, 'orders')) return deny()
    const b = await jsonBody(req)
    const items = itemsOf(b.items)
    if (!items.length)
      return Response.json({
        lines: [],
        goods: 0,
        subtotal: 0,
        discountTotal: 0,
        applied: [],
        freeShipping: false,
        code: null,
        errors: [],
      })
    const priced = await priceCartOnServer(req.payload, {
      items,
      code: typeof b.code === 'string' && b.code.trim() ? b.code.trim() : null,
      customer: {
        email: typeof b.email === 'string' ? b.email : null,
        phone: typeof b.phone === 'string' ? formatPhone(b.phone) : null,
      },
    })
    const r = priced.result
    return Response.json({
      lines: r.lines.map((l) => {
        const src = priced.lines[l.index]
        return {
          product: l.product,
          variant: l.variant,
          title: l.title ?? src?.title ?? '',
          options: l.options ?? src?.options ?? '',
          price: l.price,
          quantity: l.quantity,
          total: l.total,
          gift: l.gift,
          inventory: src?.inventory ?? null,
        }
      }),
      subtotal: r.subtotal,
      discountTotal: r.discountTotal,
      goods: r.goods,
      applied: r.applied.map((a) => ({ title: a.title, amount: a.amount, code: a.code ?? null })),
      freeShipping: r.freeShipping,
      code: priced.code,
      errors: priced.errors,
    })
  },
}

const create: Endpoint = {
  path: '/manual/create',
  method: 'post',
  handler: async (req) => {
    if (!can(req.user, 'orders')) return deny()
    const b = await jsonBody(req)
    const channel = MANUAL_CHANNELS.some((c) => c.value === b.channel)
      ? (b.channel as Channel)
      : 'phone'
    const user = req.user as { name?: string | null; email?: string | null } | null
    const r = await placeOrder(
      req.payload,
      {
        form: (b.form ?? {}) as Partial<CheckoutForm>,
        items: itemsOf(b.items),
        code: typeof b.code === 'string' ? b.code : null,
      },
      null,
      { channel, confirmed: b.confirmed !== false, by: user?.name || user?.email || 'менеджер' },
    )
    if (!r.ok)
      return Response.json(
        { ok: false, message: r.message, errors: r.errors },
        { status: r.status },
      )
    const { order } = r
    // An unfinished checkout with the same phone closes; the buyer's «прийнято» (a card order: once it's paid)
    await markOrdered(req.payload, undefined, order).catch((e) =>
      req.payload.logger.error(`draft close: ${(e as Error).message}`),
    )
    if (order.customerEmail && (order.payment?.type !== 'card' || order.paymentStatus === 'paid'))
      void orderPlaced(req.payload, order)
    if (order.payment?.type !== 'card' || order.paymentStatus === 'paid')
      smsOrderPlaced(req.payload, order)
    return Response.json({
      ok: true,
      id: order.id,
      number: order.orderNumber,
      link: `${siteUrl()}${thankYouPath(order)}`,
      channel: CHANNELS[channel],
    })
  },
}

export const manualEndpoints: Endpoint[] = [products, buyer, preview, create]
