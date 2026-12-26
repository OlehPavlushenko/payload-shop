// POST /next/spin { email }: the spin-to-win draw, decided on the server (the page only animates to it). A logged-in
// buyer always spins with the account e-mail (the personal code is checked against it at checkout); the answer names it.
// - One spin per address: the result is kept on the subscriber (Subscribers.wheel: when, prize, personal code); a
//   second spin with the same e-mail returns the prize (`already: true`) — no new discount. The code itself is shown
//   again only to the signed-in owner of that e-mail; anyone else gets `mailed: true` and the code goes by e-mail to
//   that address (once an hour), so typing someone else's e-mail never reveals their code.
// - A miss may be tried again with the same address after RETRY_DAYS (a new draw); a prize never.
// - A prize is a personal code made from the segment's code (Promo global wheel.segments): e.g. WHEEL10-K7Q2M
//   with the same discount rule, one use, only for this e-mail (Discounts.onlyEmail), valid 14 days. Without a
//   discount behind the segment's code, the segment's code itself is given.
// - The pick is a weighted draw seeded by a hash of the email and PAYLOAD_SECRET (weight = chance).
// - At most 3 spins a day from one IP address (so people don't try a dozen e-mails).
// Returns { index, code, label, empty, already }. Uses node:crypto and the Payload Local API.
import { randomBytes, randomInt } from 'node:crypto'

import { secretHash } from '@/lib/sign.server'
import configPromise from '@payload-config'
import { getPayload } from 'payload'
import type { NextRequest } from 'next/server'

import { buyerLetter } from '@/lib/emails.server'
import { guestMode } from '@/lib/guest'
import { esc } from '@/lib/html'
import { ipOf, rateAllowed, rateHit } from '@/lib/http.server'
import { featureGate } from '@/lib/features'

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
const PER_IP_DAY = 3
const CODE_DAYS = 14
const RETRY_DAYS = 7

// Unambiguous letters and digits for the personal part (no 0/O, 1/I)
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const suffix = () => [...randomBytes(5)].map((b) => ALPHABET[b % ALPHABET.length]).join('')

export async function POST(req: NextRequest): Promise<Response> {
  const off = featureGate('popups')
  if (off) return off
  const body = (await req.json().catch(() => ({}))) as { email?: unknown }
  const payload = await getPayload({ config: configPromise })
  // A logged-in buyer spins with the account's e-mail (the checkout checks the code against it), whatever was typed
  const { user } = await payload.auth({ headers: req.headers }).catch(() => ({ user: null }))
  const account = user?.collection === 'users' && user.email ? user.email : ''
  const email = String(account || body.email || '')
    .trim()
    .toLowerCase()
  if (!EMAIL.test(email) || email.length > 200) {
    return Response.json({ error: 'Вкажіть правильний email' }, { status: 400 })
  }

  const promo = await payload.findGlobal({ slug: 'promo', overrideAccess: true, depth: 0 })
  const segments = promo.wheel?.segments ?? []
  if (!promo.wheel?.enabled || segments.length < 2) {
    return Response.json({ error: 'Колесо зараз не крутиться.' }, { status: 503 })
  }

  // The guest copy (lib/guest) keeps nothing: every spin is new and wins the sector's shared code
  if (guestMode()) {
    const wins = segments.flatMap((s, index) => (s.empty || !s.code ? [] : [{ ...s, index }]))
    const s = wins[randomInt(Math.max(wins.length, 1))]
    if (!s) return Response.json({ error: 'Колесо зараз не крутиться.' }, { status: 503 })
    return Response.json({
      index: s.index,
      code: s.code,
      label: s.label,
      empty: false,
      already: false,
      email,
    })
  }

  // Already spun with this address: the same result again
  const { docs } = await payload.find({
    collection: 'subscribers',
    where: { email: { equals: email } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  const sub = docs[0]
  const last = sub?.wheel
  const again =
    !!last?.spunAt && !last.code && Date.now() - Date.parse(last.spunAt) >= RETRY_DAYS * 86400_000
  if (sub?.wheel?.spunAt && !again) {
    const index = sub.wheel.segment ?? 0
    const seg = segments[index]
    const label = sub.wheel.prize ?? seg?.label ?? ''
    const code = sub.wheel.code ?? ''
    // Only the account's owner sees the code again; otherwise it goes to the address itself
    if (code && account !== email) {
      if (rateAllowed(`spin-mail:${email}`, 1, 3600_000)) {
        rateHit(`spin-mail:${email}`, 3600_000)
        void buyerLetter(payload, email, 'Ваш код з колеса знижок', 'Ваш приз', [
          `Ви вже крутили колесо з цією адресою: ваш приз — <b>${esc(label)}</b>.`,
          `Код: <b>${esc(code)}</b>. Він особистий: діє лише з цією поштою при оформленні.`,
        ]).catch((e) => payload.logger.warn(`spin: resend failed: ${(e as Error).message}`))
      }
      return Response.json({
        index,
        code: '',
        label,
        empty: false,
        already: true,
        mailed: true,
        email,
      })
    }
    return Response.json({ index, code, label, empty: !code, already: true, email })
  }

  const ipKey = `spin:${ipOf(req)}`
  const now = Date.now()
  if (!rateAllowed(ipKey, PER_IP_DAY, 86400_000)) {
    return Response.json(
      { error: 'Колесо можна крутити кілька разів на день. Спробуйте завтра.' },
      { status: 429 },
    )
  }

  // A number in [0, 1) that depends only on the email (and the server secret, so it can't be precomputed).
  const digest = secretHash(`spin:${email}${again ? `:${last?.spunAt}` : ''}`).digest()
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

  // The prize as a personal one-time code on the segment's discount rule
  let code = ''
  if (!pick.empty && pick.code) {
    const base = pick.code.toUpperCase()
    code = base
    try {
      const { docs: tpl } = await payload.find({
        collection: 'discounts',
        where: { code: { equals: base } },
        limit: 1,
        depth: 0,
        overrideAccess: true,
      })
      const t = tpl[0]
      if (t) {
        code = `${base}-${suffix()}`
        await payload.create({
          collection: 'discounts',
          overrideAccess: true,
          data: {
            code,
            title: `Колесо: ${email}`,
            type: t.type,
            percent: t.percent,
            amount: t.amount,
            minSubtotal: t.minSubtotal,
            usageLimit: 1,
            oncePerCustomer: true,
            onlyEmail: email,
            endsAt: new Date(now + CODE_DAYS * 86400_000).toISOString(),
            active: true,
          } as never,
        })
      }
    } catch (e) {
      // The segment's own code is a template kept off: without a personal copy there is nothing to give
      payload.logger.error(`spin: personal code failed for ${base}: ${(e as Error).message}`)
      return Response.json(
        { error: 'Не вдалося видати приз. Спробуйте ще раз за хвилину.' },
        { status: 500 },
      )
    }
  }

  // Remember the spin on the subscriber (new or existing)
  const wheel = {
    spunAt: new Date(now).toISOString(),
    prize: pick.label,
    code,
    segment: pick.index,
  }
  try {
    if (sub)
      await payload.update({
        collection: 'subscribers',
        id: sub.id,
        data: { wheel },
        overrideAccess: true,
      })
    else
      await payload.create({
        collection: 'subscribers',
        data: { email, source: 'wheel', wheel },
        overrideAccess: true,
      })
  } catch (e) {
    payload.logger.warn(`spin: could not save the subscriber: ${(e as Error).message}`)
  }
  rateHit(ipKey, 86400_000)

  return Response.json({
    index: pick.index,
    code,
    label: pick.label,
    empty: !!pick.empty,
    already: false,
    email,
  })
}
