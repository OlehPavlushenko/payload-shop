// POST /next/cart/price { items: [{ product, variant, quantity }], code?, bundles?, email?, phone? } → CartPrice
// (lib/discounts/cartPricing): the discounts engine on the buyer's cart — the same one the checkout uses
// (lib/discounts/server: automatic discounts, the entered code with its checks, «Більше — вигідніше», the sets, the
// best set for the buyer) — so the cart drawer and the checkout show each line's discounts, the summary rows, gifts,
// free delivery, the code's state and the hints before the order. Prices come from the database; nothing is saved.
// A logged-in buyer's account and the checkout's email / phone are passed for «first order» and per-buyer limits.
// Payload Local API.
import configPromise from '@payload-config'
import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'

import type { CartPrice } from '@/lib/discounts/cartPricing'
import { priceCartOnServer, type CartLineIn } from '@/lib/discounts/server'
import type { Media, Product } from '@/payload-types'

const NO_STORE = { 'Cache-Control': 'private, no-store' }

export async function POST(req: Request): Promise<Response> {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  const items: CartLineIn[] = (Array.isArray(body?.items) ? body.items : [])
    .slice(0, 50)
    .map((x) => x as { product?: unknown; variant?: unknown; quantity?: unknown })
    .map((x) => ({ product: Number(x.product), variant: x.variant ? Number(x.variant) : null, quantity: Math.floor(Number(x.quantity)) }))
    .filter((x) => Number.isInteger(x.product) && x.quantity > 0 && x.quantity <= 99 && (x.variant === null || Number.isInteger(x.variant)))
  const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await getHeaders() }).catch(() => ({ user: null }))
  const priced = await priceCartOnServer(payload, {
    items,
    code: text(body?.code, 40) || null,
    bundles: body?.bundles,
    customer: { userId: user?.collection === 'users' ? user.id : null, email: text(body?.email, 120) || null, phone: text(body?.phone, 30) || null },
  })
  const r = priced.result

  // Gift lines with their link and photo
  const gifts: CartPrice['gifts'] = []
  for (const g of r.lines.filter((l) => l.gift)) {
    const p = (await payload.findByID({ collection: 'products', id: g.product, depth: 1, overrideAccess: true }).catch(() => null)) as Product | null
    const img = p?.gallery?.[0]?.image
    gifts.push({
      product: g.product,
      variant: g.variant,
      title: g.title ?? p?.title ?? 'Подарунок',
      options: g.options ?? '',
      price: g.price,
      total: g.total,
      image: img && typeof img === 'object' ? ((img as Media).url ?? null) : null,
      slug: p?.slug ?? '',
    })
  }

  const short = (d: { id: string; title: string; amount: number }) => ({ id: d.id, title: d.title, amount: d.amount })
  const codeHit = priced.code?.ok ? r.applied.find((a) => a.code === priced.code?.code) : undefined
  const answer: CartPrice = {
    // Each line with its product discounts (order discounts are summary rows)
    lines: r.lines
      .filter((l) => !l.gift)
      .map((l) => {
        const own = l.discounts.filter((d) => d.amount > 0 && d.class === 'product')
        return { discounts: own.map(short), total: l.price * l.quantity - own.reduce((s, d) => s + d.amount, 0) }
      }),
    gifts,
    rows: r.applied
      .filter((a) => a.amount > 0)
      .map((a) => ({
        id: a.id,
        label: a.builtin === 'bundle' ? priced.bundleTitle || a.title : a.code ? `Промокод ${a.code}` : a.title,
        amount: a.amount,
        ...(a.code ? { code: a.code } : {}),
      })),
    subtotal: r.lines.reduce((s, l) => s + l.price * l.quantity, 0),
    discountTotal: r.discountTotal,
    goods: r.goods,
    freeShipping: r.freeShipping,
    freeShippingFrom: priced.freeShippingFrom,
    code: priced.code ? { ...priced.code, ...(codeHit ? { amount: codeHit.amount } : {}) } : null,
    notes: r.notes,
    hints: r.hints,
    sets: r.sets,
  }
  return Response.json(answer, { headers: NO_STORE })
}
