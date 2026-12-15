// POST /next/subscription { key, action, … }: the buyer's actions on the subscription page (/subscription/<key>, the
// signed link from the reminders; no sign-in): confirm the delivery (card → { pay } for WayForPay, cash → the order's
// page), skip, move, interval, quantity, payment, pause, resume, cancel. Same-origin only, 30 actions per IP in
// 10 minutes. Answers { ok, message, view, redirect?, pay? } or { ok: false, message }. App «subscriptions» only.
// Uses lib/subscriptions.server.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { originOf } from '@/lib/checkout/origin'
import { thankYouPath } from '@/lib/checkout/placeOrder.server'
import { featureGate } from '@/lib/features'
import { ipOf, rateLimit, sameOrigin } from '@/lib/http.server'
import { act, subByKey, subView, type Action } from '@/lib/subscriptions.server'

const ACTIONS = new Set([
  'confirm',
  'skip',
  'move',
  'interval',
  'quantity',
  'payment',
  'pause',
  'resume',
  'cancel',
])

export async function POST(req: NextRequest): Promise<Response> {
  const off = featureGate('subscriptions')
  if (off) return off
  if (!sameOrigin(req))
    return Response.json({ ok: false, message: 'Доступ заборонено' }, { status: 403 })
  if (!rateLimit(`subscription:${ipOf(req)}`, 30, 600_000))
    return Response.json(
      { ok: false, message: 'Забагато спроб. Зачекайте кілька хвилин.' },
      { status: 429 },
    )
  const body = (await req.json().catch(() => null)) as
    (Record<string, unknown> & { key?: unknown; action?: unknown }) | null
  if (!body || typeof body.action !== 'string' || !ACTIONS.has(body.action))
    return Response.json({ ok: false, message: 'Невідома дія' }, { status: 400 })
  const payload = await getPayload({ config: configPromise })
  const sub = await subByKey(payload, body.key)
  if (!sub)
    return Response.json(
      { ok: false, message: 'Посилання застаріло або неправильне.' },
      { status: 404 },
    )
  try {
    const r = await act(payload, sub, body as unknown as Action, { origin: originOf(req) })
    if (!r.ok) return Response.json({ ok: false, message: r.message }, { status: r.status ?? 400 })
    return Response.json({
      ok: true,
      message: r.message,
      view: await subView(payload, r.sub),
      ...(r.order ? { redirect: thankYouPath(r.order) } : {}),
      ...(r.pay ? { pay: r.pay } : {}),
    })
  } catch (e) {
    payload.logger.error(`subscription ${sub.id}: ${(e as Error).message}`)
    return Response.json(
      { ok: false, message: 'Не вдалося. Спробуйте ще раз або напишіть нам.' },
      { status: 500 },
    )
  }
}
