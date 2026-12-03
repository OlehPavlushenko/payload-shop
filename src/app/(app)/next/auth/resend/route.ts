// POST /next/auth/resend { email } — «Надіслати лист ще раз» for an account whose e-mail isn't confirmed yet: sends
// the «Підтвердіть пошту» letter again (lib/verifyEmail; a new link if the old one is gone). Always answers ok, so
// it doesn't reveal which addresses have accounts; at most 3 letters an hour per IP and one a minute per address.
// Payload Local API (db adapter for the hidden token), node:crypto.
import configPromise from '@payload-config'
import { randomBytes } from 'node:crypto'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'

import { VERIFY_SUBJECT, verifyEmailHTML } from '@/lib/verifyEmail'

const byIp = new Map<string, number[]>()
const byEmail = new Map<string, number>()

export async function POST(req: NextRequest): Promise<Response> {
  const ok = Response.json({ ok: true })
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'local'
  const now = Date.now()
  const times = (byIp.get(ip) ?? []).filter((t) => now - t < 3600_000)
  if (times.length >= 3) return Response.json({ ok: false, message: 'Забагато спроб. Спробуйте за годину.' }, { status: 429 })

  const b = (await req.json().catch(() => ({}))) as { email?: string }
  const email = String(b.email ?? '').trim().toLowerCase().slice(0, 200)
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Response.json({ ok: false, message: 'Вкажіть пошту.' }, { status: 400 })
  if (now - (byEmail.get(email) ?? 0) < 60_000) return ok
  times.push(now)
  byIp.set(ip, times)
  byEmail.set(email, now)

  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'users',
    where: { and: [{ email: { equals: email } }, { _verified: { not_equals: true } }] } as never,
    limit: 1,
    depth: 0,
    overrideAccess: true,
    showHiddenFields: true,
  })
  const user = docs[0] as (typeof docs)[number] & { _verificationToken?: string | null }
  if (!user) return ok
  let token = user._verificationToken
  if (!token) {
    token = randomBytes(20).toString('hex')
    await payload.db.updateOne({ collection: 'users', id: user.id, data: { _verificationToken: token } })
  }
  try {
    await payload.sendEmail({ to: user.email, subject: VERIFY_SUBJECT, html: verifyEmailHTML(token, user) })
  } catch (e) {
    payload.logger.error(`resend verification: ${(e as Error).message}`)
  }
  return ok
}
