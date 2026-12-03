// POST /next/reviews — a buyer's review from the product page (lib/reviews.server) → { ok } or { ok: false, message }:
// JSON { product, rating, name, email?, text, company }, or multipart form data with the same fields and up to 3
// «photos» files. Same-origin only; «company» is a honeypot.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { originOf } from '@/lib/checkout/origin'
import { submitReview, type ReviewFile } from '@/lib/reviews.server'

export async function POST(req: NextRequest): Promise<Response> {
  const from = req.headers.get('origin')
  if (from && from !== originOf(req)) return Response.json({ ok: false }, { status: 403 })
  let body: Record<string, unknown> | null = null
  const files: ReviewFile[] = []
  if ((req.headers.get('content-type') ?? '').includes('multipart/form-data')) {
    const form = await req.formData().catch(() => null)
    if (form) {
      body = Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === 'string'))
      for (const v of form.getAll('photos').slice(0, 4)) {
        if (typeof v === 'string') continue
        files.push({ data: Buffer.from(await v.arrayBuffer()), mimetype: v.type, name: v.name, size: v.size })
      }
    }
  } else {
    body = await req.json().catch(() => null)
  }
  if (!body) return Response.json({ ok: false, message: 'Порожній запит' }, { status: 400 })
  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || 'local'
  try {
    const payload = await getPayload({ config: configPromise })
    const r = await submitReview(payload, body, ip, files)
    return Response.json(r, { status: r.ok ? 200 : 400 })
  } catch (e) {
    console.error('review:', (e as Error).message)
    return Response.json({ ok: false, message: 'Не вдалося надіслати. Спробуйте ще раз.' }, { status: 500 })
  }
}
