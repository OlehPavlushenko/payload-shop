// POST /next/subscription { key, action, … }: the buyer's actions on the subscription page (/subscription/<key>, the
// signed link from the reminders; no sign-in): confirm the delivery (card → { pay } for WayForPay, cash → the order's
// page), skip, move, interval, quantity, payment, pause, resume, cancel. Same-origin only, 30 actions per IP in
// 10 minutes. Answers { ok, message, view, redirect?, pay? } or { ok: false, message }. App «subscriptions» only.
// Uses lib/subscriptions.server.
import { fail } from '@/lib/api.server'
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { originOf } from '@/lib/checkout/origin'
import { thankYouPath } from '@/lib/checkout/orderPay.server'
import { featureGate } from '@/lib/features'
import { ipOf, rateLimit, sameOrigin } from '@/lib/http.server'
import { act, type Action } from '@/lib/subscriptions.server'
import { subByKey } from '@/lib/subscriptionKit.server'
import { subView } from '@/lib/subscriptionView.server'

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
  if (!sameOrigin(req)) return fail('Доступ заборонено', 403)
  if (!rateLimit(`subscription:${ipOf(req)}`, 30, 600_000))
    return fail('Забагато спроб. Зачекайте кілька хвилин.', 429)
  const body = (await req.json().catch(() => null)) as
    (Record<string, unknown> & { key?: unknown; action?: unknown }) | null
  if (!body || typeof body.action !== 'string' || !ACTIONS.has(body.action))
    return fail('Невідома дія', 400)
  const payload = await getPayload({ config: configPromise })
  const sub = await subByKey(payload, body.key)
  if (!sub) return fail('Посилання застаріло або неправильне.', 404)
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
    return fail('Не вдалося. Спробуйте ще раз або напишіть нам.', 500)
  }
}
