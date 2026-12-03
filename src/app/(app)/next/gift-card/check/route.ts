// POST /next/gift-card/check { code }: the checkout's «Подарунковий сертифікат» field — is the code usable and how
// much is left ({ ok, code, balance, expiresAt } or { ok: false, message }). At most 10 checks an hour per IP (codes
// can't be guessed by trying). The checkout itself checks again (lib/checkout/placeOrder.server). Payload Local API.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { usableGiftCard } from '@/lib/giftCards.server'

const tries = new Map<string, number[]>()

export async function POST(req: NextRequest): Promise<Response> {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  const now = Date.now()
  const recent = (tries.get(ip) ?? []).filter((t) => now - t < 3600_000)
  if (recent.length >= 10) return Response.json({ ok: false, message: 'Забагато спроб. Спробуйте за годину.' }, { status: 429 })
  recent.push(now)
  tries.set(ip, recent)

  const b = (await req.json().catch(() => ({}))) as { code?: unknown }
  const payload = await getPayload({ config: configPromise })
  const r = await usableGiftCard(payload, String(b.code ?? '').slice(0, 40))
  if (!r.ok) return Response.json({ ok: false, message: r.message })
  return Response.json({ ok: true, code: r.card.code, balance: r.card.balance ?? 0, expiresAt: r.card.expiresAt ?? null })
}
