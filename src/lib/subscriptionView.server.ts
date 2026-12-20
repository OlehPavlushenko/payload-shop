// What a subscription looks like to the buyer's page, the cabinet and the admin: the next box priced now with its
// discount (boxOf), the intervals it may switch to (intervalsOf), everything a page shows (subView) and the buyer's
// subscriptions (buyerSubscriptions). Uses the Payload Local API, lib/discounts/server, lib/subscriptions.
import type { Payload } from 'payload'
import type { Media, Order, Product, Subscription } from '@/payload-types'
import type { CheckoutForm } from './checkout/options'
import { priceCartOnServer } from './discounts/server'
import { productSubPercent, subPlans, type SubRules } from './subscriptions'
import { idOf, subRules, subPath } from './subscriptionKit.server'

// ── What the next delivery costs ─────────────────────────────────────────────────────────────────────
export type BoxLine = {
  product: number
  variant: number | null
  title: string
  slug: string
  image: string | null
  quantity: number
  price: number
  total: number
  available: boolean
}
export type Box = {
  lines: BoxLine[]
  subtotal: number
  goods: number
  discount: number
  percent: number
  errors: string[]
}

/** The subscription's box priced now, with its discount (as the order would get it). */
/** The intervals a buyer may switch this subscription to: the shop's and its products' plans (e.g. every 15 days). */
export async function intervalsOf(
  payload: Payload,
  sub: Subscription,
  rules: SubRules,
): Promise<number[]> {
  const ids = (sub.lines ?? [])
    .map((l) => (typeof l.product === 'object' ? l.product?.id : l.product))
    .filter((x): x is number => typeof x === 'number')
  const { docs } = ids.length
    ? await payload.find({
        collection: 'products',
        where: { id: { in: ids } },
        depth: 0,
        pagination: false,
        overrideAccess: true,
        select: { subscription: true, landing: true },
      })
    : { docs: [] }
  const days = new Set(rules.intervals)
  for (const p of docs)
    for (const plan of subPlans(p as Parameters<typeof subPlans>[0], rules)) days.add(plan.days)
  return [...days].sort((a, b) => a - b)
}

export async function boxOf(payload: Payload, sub: Subscription): Promise<Box> {
  const items = (sub.lines ?? [])
    .map((l) => ({
      product: idOf(l.product)!,
      variant: idOf(l.variant),
      quantity: l.quantity ?? 1,
    }))
    .filter((l) => l.product)
  const priced = await priceCartOnServer(payload, {
    items,
    subscribe: items.map((i) => ({ ...i, days: sub.days ?? 30 })),
  })
  const r = priced.result
  const rules = await subRules(payload)
  const lines: BoxLine[] = priced.lines.map((l, i) => ({
    product: l.product,
    variant: l.variant,
    title: l.options ? `${l.title} (${l.options})` : l.title,
    slug: l.slug,
    image: l.image,
    quantity: l.quantity,
    price: l.price,
    total: r.lines[i]?.total ?? l.price * l.quantity,
    available: l.inventory >= l.quantity,
  }))
  // Gone products (unpublished) are missing from priced.lines: named from the stored title
  for (const l of sub.lines ?? []) {
    if (!lines.some((x) => x.product === idOf(l.product) && x.variant === idOf(l.variant)))
      lines.push({
        product: idOf(l.product) ?? 0,
        variant: idOf(l.variant),
        title: l.title ?? 'Товар',
        slug: '',
        image: null,
        quantity: l.quantity ?? 1,
        price: 0,
        total: 0,
        available: false,
      })
  }
  const products = await payload.find({
    collection: 'products',
    where: { id: { in: items.map((i) => i.product) } },
    depth: 0,
    limit: 50,
    overrideAccess: true,
    select: { subscription: true },
  })
  const percent = Math.max(
    0,
    ...products.docs.map((p) => productSubPercent(p as Product, rules) ?? 0),
  )
  return {
    lines,
    subtotal: r.subtotal,
    goods: r.goods,
    discount: r.discountTotal,
    percent,
    errors: priced.errors,
  }
}

// ── For the buyer's page, the cabinet and the admin ─────────────────────────────────────────────────
export type SubView = {
  id: number
  key: string
  status: Subscription['status']
  days: number
  nextDate: string | null
  pausedUntil: string | null
  payment: 'card' | 'cod'
  delivery: string
  contact: { fullName: string; phone: string }
  count: number
  needsCall: boolean
  box: Box
  orders: {
    id: number
    number: number
    date: string
    amount: number
    status: string
    paid: boolean
    link: string
  }[]
  timeline: { at: string; note: string; by: string }[]
  rules: Pick<SubRules, 'intervals' | 'cod' | 'remindDays'>
}

/** Everything a page shows about a subscription. */
export async function subView(payload: Payload, sub: Subscription): Promise<SubView> {
  const [box, rules, orders] = await Promise.all([
    boxOf(payload, sub),
    subRules(payload),
    payload.find({
      collection: 'orders',
      where: {
        or: [
          { 'subscription.ref': { equals: sub.id } },
          ...(sub.originOrder ? [{ orderNumber: { equals: sub.originOrder } }] : []),
        ],
      },
      sort: '-createdAt',
      limit: 24,
      depth: 0,
      overrideAccess: true,
      select: {
        orderNumber: true,
        createdAt: true,
        amount: true,
        status: true,
        paymentStatus: true,
        accessToken: true,
      },
    }),
  ])
  const { thankYouPath } = await import('./checkout/orderPay.server')
  const form = (sub.form ?? {}) as Partial<CheckoutForm>
  const { deliveryLine } = await import('./checkout/options')
  return {
    id: sub.id,
    key: subPath(sub.id).split('/').pop()!,
    status: sub.status,
    days: sub.days ?? 30,
    nextDate: sub.nextDate ?? null,
    pausedUntil: sub.pausedUntil ?? null,
    payment: sub.payment === 'cod' ? 'cod' : 'card',
    delivery: form.carrier ? deliveryLine(form as CheckoutForm) : '',
    contact: { fullName: sub.contact?.fullName ?? '', phone: sub.contact?.phone ?? '' },
    count: sub.count ?? 1,
    needsCall: !!sub.cycle?.needsCall,
    box,
    orders: orders.docs.map((o) => ({
      id: o.id,
      number: o.orderNumber ?? 0,
      date: o.createdAt,
      amount: o.amount ?? 0,
      status: o.status ?? 'processing',
      paid: o.paymentStatus === 'paid',
      link: thankYouPath(o as Order),
    })),
    timeline: [...(sub.timeline ?? [])]
      .reverse()
      .map((e) => ({ at: e.at ?? '', note: e.note ?? '', by: e.by ?? '' })),
    rules: {
      intervals: await intervalsOf(payload, sub, rules),
      cod: rules.cod,
      remindDays: rules.remindDays,
    },
  }
}

/** The buyer's subscriptions (the cabinet): by account or the account's e-mail. */
export async function buyerSubscriptions(
  payload: Payload,
  user: { id: number; email?: string | null },
) {
  const { docs } = await payload.find({
    collection: 'subscriptions',
    where: {
      or: [
        { customer: { equals: user.id } },
        ...(user.email ? [{ 'contact.email': { equals: user.email.toLowerCase() } }] : []),
      ],
    },
    sort: '-createdAt',
    limit: 20,
    depth: 0,
    overrideAccess: true,
  })
  return docs as Subscription[]
}

export const lineImage = (m: unknown) =>
  m && typeof m === 'object' ? ((m as Media).url ?? null) : null
