// POST /next/cart/price { items: [{ product, variant, quantity }], code?, bundles?, subscribe?, email?, phone? } → CartPrice
// (lib/discounts/cartPricing): the discounts engine on the buyer's cart — the same one the checkout uses
// (lib/discounts/server: automatic discounts, the entered code with its checks, «Більше — вигідніше», the sets, the
// best set for the buyer) — so the cart drawer and the checkout show each line's discounts, the summary rows, gifts,
// free delivery, the code's state and the hints before the order. Prices come from the database; nothing is saved.
// A logged-in buyer's account and the checkout's email / phone are passed for «first order» and per-buyer limits.
// Guessing codes is limited: at most 20 different codes per IP in 10 minutes (lib/http.server), then the code waits.
// Payload Local API.
import configPromise from '@payload-config'
import { headers as getHeaders } from 'next/headers'
import { getPayload } from 'payload'

import { cartLinesIn, giftInfo } from '@/lib/checkout/lines'
import { ipOf, rateAllowed, rateHit } from '@/lib/http.server'
import { normalizeCode } from '@/lib/discount'
import type { CartPrice } from '@/lib/discounts/cartPricing'
import { priceCartOnServer } from '@/lib/discounts/server'

const TRY_WINDOW = 10 * 60_000
const NO_STORE = { 'Cache-Control': 'private, no-store' }

export async function POST(req: Request): Promise<Response> {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
  const items = cartLinesIn(body?.items)
  const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

  // A new code counts against the IP's tries; the same code again (each cart change re-prices) doesn't
  let code = normalizeCode(text(body?.code, 40)) || null
  let tooMany = false
  if (code) {
    const ip = ipOf(req)
    const seen = `promo-seen:${ip}:${code}`
    if (rateAllowed(seen, 1, TRY_WINDOW)) {
      if (rateAllowed(`promo-try:${ip}`, 20, TRY_WINDOW)) {
        rateHit(`promo-try:${ip}`, TRY_WINDOW)
        rateHit(seen, TRY_WINDOW)
      } else {
        tooMany = true
        code = null
      }
    }
  }

  const payload = await getPayload({ config: configPromise })
  const { user } = await payload.auth({ headers: await getHeaders() }).catch(() => ({ user: null }))
  const priced = await priceCartOnServer(payload, {
    items,
    code,
    bundles: body?.bundles,
    subscribe: body?.subscribe,
    // A logged-in buyer without a typed e-mail: the account's, as the checkout will use it, so a code issued for
    // another address isn't counted here and refused there
    customer: {
      userId: user?.collection === 'users' ? user.id : null,
      email: text(body?.email, 120) || (user?.collection === 'users' ? user.email : null) || null,
      phone: text(body?.phone, 30) || null,
    },
  })
  const r = priced.result

  // Gift lines with their link and photo
  const gifts: CartPrice['gifts'] = []
  for (const g of r.lines.filter((l) => l.gift)) {
    const p = await giftInfo(payload, g.product)
    gifts.push({
      product: g.product,
      variant: g.variant,
      title: g.title ?? p?.title ?? 'Подарунок',
      options: g.options ?? '',
      price: g.price,
      total: g.total,
      image: p?.image ?? null,
      slug: p?.slug ?? '',
    })
  }

  const short = (d: { id: string; title: string; amount: number }) => ({
    id: d.id,
    title: d.title,
    amount: d.amount,
  })
  const codeHit = priced.code?.ok ? r.applied.find((a) => a.code === priced.code?.code) : undefined
  const answer: CartPrice = {
    // Each line with its product discounts (order discounts are summary rows)
    lines: r.lines
      .filter((l) => !l.gift)
      .map((l) => {
        const own = l.discounts.filter((d) => d.amount > 0 && d.class === 'product')
        return {
          discounts: own.map(short),
          total: l.price * l.quantity - own.reduce((s, d) => s + d.amount, 0),
        }
      }),
    gifts,
    rows: r.applied
      .filter((a) => a.amount > 0)
      .map((a) => ({
        id: a.id,
        label:
          a.builtin === 'bundle'
            ? priced.bundleTitle || a.title
            : a.code
              ? `Промокод ${a.code}`
              : a.title,
        amount: a.amount,
        ...(a.code ? { code: a.code } : {}),
      })),
    subtotal: r.lines.reduce((s, l) => s + l.price * l.quantity, 0),
    discountTotal: r.discountTotal,
    goods: r.goods,
    freeShipping: r.freeShipping,
    freeShippingFrom: priced.freeShippingFrom,
    bonusRoom: priced.bonusRoom,
    code: tooMany
      ? {
          code: text(body?.code, 40),
          ok: false,
          message: 'Забагато спроб. Спробуйте промокод за 10 хвилин.',
        }
      : priced.code
        ? { ...priced.code, ...(codeHit ? { amount: codeHit.amount } : {}) }
        : null,
    notes: r.notes,
    hints: r.hints,
    setHints: priced.setHints,
    goals: r.goals,
    sets: r.sets,
  }
  return Response.json(answer, { headers: NO_STORE })
}
