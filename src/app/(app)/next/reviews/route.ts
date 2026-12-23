// POST /next/reviews — a buyer's review from the product page (lib/reviews.server) → { ok } or { ok: false, message }:
// JSON { product, rating, name, email?, text, company }, or multipart form data with the same fields and up to 3
// «photos» files. Same-origin only; «company» is a honeypot.
import { fail } from '@/lib/api.server'
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { featureGate } from '@/lib/features'
import { ipOf, rateLimit, sameOrigin } from '@/lib/http.server'
import { submitReview, type ReviewFile } from '@/lib/reviews.server'
import { logError } from '@/lib/log.server'

/** Three photos of 4 MB and the text (lib/reviews.server PHOTO_MAX). */
const BODY_MAX = 13 * 1024 * 1024

export async function POST(req: NextRequest): Promise<Response> {
  const off = featureGate('reviews')
  if (off) return off
  if (!sameOrigin(req)) return Response.json({ ok: false }, { status: 403 })
  // Before the photos are read into memory: how much, and how often from one address
  if (Number(req.headers.get('content-length') ?? 0) > BODY_MAX)
    return fail('Фото завеликі: до 3 фото по 4 МБ.', 413)
  const ip = ipOf(req)
  if (!rateLimit(`review-post:${ip}`, 15, 10 * 60_000))
    return fail('Забагато спроб. Спробуйте за 10 хвилин.', 429)
  let body: Record<string, unknown> | null = null
  const files: ReviewFile[] = []
  if ((req.headers.get('content-type') ?? '').includes('multipart/form-data')) {
    const form = await req.formData().catch(() => null)
    if (form) {
      body = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string'))
      for (const v of form.getAll('photos').slice(0, 4)) {
        if (typeof v === 'string') continue
        files.push({
          data: Buffer.from(await v.arrayBuffer()),
          mimetype: v.type,
          name: v.name,
          size: v.size,
        })
      }
    }
  } else {
    body = await req.json().catch(() => null)
  }
  if (!body) return fail('Порожній запит', 400)
  try {
    const payload = await getPayload({ config: configPromise })
    // A signed-in buyer: their account e-mail (proves the purchase, lib/reviews.server)
    const { user } = await payload.auth({ headers: req.headers }).catch(() => ({ user: null }))
    const account = user?.collection === 'users' && user.email ? user.email : ''
    const r = await submitReview(payload, body, ip, files, account)
    return Response.json(r, { status: r.ok ? 200 : 400 })
  } catch (e) {
    logError('review', e)
    return fail('Не вдалося надіслати. Спробуйте ще раз.', 500)
  }
}
