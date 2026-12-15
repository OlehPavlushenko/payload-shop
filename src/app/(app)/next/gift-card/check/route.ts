// POST /next/gift-card/check { code }: the checkout's «Подарунковий сертифікат» field — is the code usable and how
// much is left ({ ok, code, balance, expiresAt } or { ok: false, message }). At most 10 checks an hour per IP (codes
// can't be guessed by trying). The checkout itself checks again (lib/checkout/placeOrder.server). Payload Local API.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { usableGiftCard } from '@/lib/giftCards.server'
import { ipOf, rateLimit } from '@/lib/http.server'

export async function POST(req: NextRequest): Promise<Response> {
  if (!rateLimit(`gift-check:${ipOf(req)}`, 10, 3600_000)) {
    return Response.json(
      { ok: false, message: 'Забагато спроб. Спробуйте за годину.' },
      { status: 429 },
    )
  }

  const b = (await req.json().catch(() => ({}))) as { code?: unknown }
  const payload = await getPayload({ config: configPromise })
  const r = await usableGiftCard(payload, String(b.code ?? '').slice(0, 40))
  if (!r.ok) return Response.json({ ok: false, message: r.message })
  return Response.json({
    ok: true,
    code: r.card.code,
    balance: r.card.balance ?? 0,
    expiresAt: r.card.expiresAt ?? null,
  })
}
