// POST /next/spin { email }: the spin-to-win draw, decided on the server (the page only animates to it).
// Segments and chances come from the Promo global (wheel.segments, weight = chance). The pick is a weighted
// draw seeded by a hash of the email and PAYLOAD_SECRET, so the same email always gets the same prize back
// without storing it. The email is saved to Subscribers (if new). Returns { index, code, label, empty, already }.
// Uses node:crypto and the Payload Local API.
import { createHash } from 'node:crypto'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import type { NextRequest } from 'next/server'

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

export async function POST(req: NextRequest): Promise<Response> {
  const body = (await req.json().catch(() => ({}))) as { email?: unknown }
  const email = String(body.email ?? '')
    .trim()
    .toLowerCase()
  if (!EMAIL.test(email) || email.length > 200) {
    return Response.json({ error: 'Вкажіть правильний email' }, { status: 400 })
  }

  const payload = await getPayload({ config: configPromise })
  const promo = await payload.findGlobal({ slug: 'promo', depth: 0 })
  const segments = promo.wheel?.segments ?? []
  if (!promo.wheel?.enabled || segments.length < 2) {
    return Response.json({ error: 'Колесо зараз не крутиться.' }, { status: 503 })
  }

  // A number in [0, 1) that depends only on the email (and the server secret, so it can't be precomputed).
  const digest = createHash('sha256')
    .update(`${process.env.PAYLOAD_SECRET ?? ''}:spin:${email}`)
    .digest()
  const r = digest.readUInt32BE(0) / 2 ** 32

  const weighted = segments.map((s, index) => ({ ...s, index })).filter((s) => (s.weight ?? 0) > 0)
  let pick = segments.map((s, index) => ({ ...s, index })).find((s) => s.empty) ?? {
    ...segments[0],
    index: 0,
  }
  if (weighted.length) {
    const total = weighted.reduce((sum, s) => sum + (s.weight ?? 0), 0)
    let left = r * total
    pick = weighted.find((s) => (left -= s.weight ?? 0) < 0) ?? weighted[weighted.length - 1]
  }

  let already = false
  try {
    const { totalDocs } = await payload.count({
      collection: 'subscribers',
      where: { email: { equals: email } },
    })
    already = totalDocs > 0
    if (!already) await payload.create({ collection: 'subscribers', data: { email, source: 'wheel' } })
  } catch (e) {
    payload.logger.warn(`spin: could not save the subscriber: ${(e as Error).message}`)
  }

  return Response.json({
    index: pick.index,
    code: pick.code.toUpperCase(),
    label: pick.label,
    empty: !!pick.empty,
    already,
  })
}
