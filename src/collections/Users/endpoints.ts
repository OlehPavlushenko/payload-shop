// The second step of sign-in from a staff member's profile (components/admin/TwoStep; rules in lib/twoStep.server):
//   GET  /api/users/:id/two-step          on / off, since when, spare codes left
//   POST /api/users/:id/two-step/start    a new key to scan (nothing is saved yet)
//   POST /api/users/:id/two-step/confirm  { secret, code, password } turns it on, signs the other devices out, answers spare codes
//                                          (the password: an unlocked computer must not lock its owner out)
//   POST /api/users/:id/two-step/spare    { code } ten new spare codes instead of the old ones
//   POST /api/users/:id/two-step/off      { code } turns it off; the owner does it for a colleague without a code
// Own account only, except that the owner sees and turns off a colleague's (a lost phone).
import type { Endpoint, PayloadRequest } from 'payload'

import { can, isStaff } from '@/access/roles'
import { fail, jsonBody, routeId, str } from '@/lib/api.server'
import { matchStep, newSecret, SECRET_SHAPE } from '@/lib/totp.server'
import { rateAllowed, rateClear, rateHit } from '@/lib/http.server'
import {
  CODE_REFUSED,
  saveTwoStep,
  spareCodes,
  spendCode,
  tellOwner,
  twoStepOf,
} from '@/lib/twoStep.server'

/** The account the request is about, or the answer why not. */
function target(req: PayloadRequest, colleagues = false) {
  const id = routeId(req)
  if (!req.user || !isStaff(req.user)) return fail('Недостатньо прав.', 403)
  if (!id) return fail('Немає такого акаунта.', 404)
  const own = req.user.id === id
  if (!own && !(colleagues && can(req.user, 'owner'))) return fail('Недостатньо прав.', 403)
  return { id, own, email: String(req.user.email) }
}

/**
 * Whoever signed in with the password alone has to sign in again. Twice: a sign-in or a token refresh that began before
 * the first time writes the old list of devices back when it ends.
 */
async function keepOnlyThisDevice(req: PayloadRequest, id: number) {
  const sid = (req.user as { _sid?: string })._sid
  for (const wait of [0, 2000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait))
    const user = await req.payload.db.findOne<{ id: number; sessions?: { id: string }[] | null }>({
      collection: 'users',
      where: { id: { equals: id } },
    })
    await req.payload.db.updateOne({
      collection: 'users',
      id,
      data: { sessions: (user?.sessions ?? []).filter((s) => s.id === sid) },
      returning: false,
    })
  }
}

export const twoStepEndpoints: Endpoint[] = [
  {
    path: '/:id/two-step',
    method: 'get',
    handler: async (req) => {
      const t = target(req, true)
      if (t instanceof Response) return t
      const has = await twoStepOf(req.payload, t.id)
      return Response.json({ on: !!has, at: has?.at ?? null, spare: has?.spare.length ?? 0 })
    },
  },
  {
    path: '/:id/two-step/start',
    method: 'post',
    handler: async (req) => {
      const t = target(req)
      if (t instanceof Response) return t
      if (await twoStepOf(req.payload, t.id)) return fail('Вхід із кодом уже увімкнено.', 409)
      const secret = newSecret()
      const shop = process.env.SITE_NAME || 'Магазин'
      const url = `otpauth://totp/${encodeURIComponent(`${shop}:${t.email}`)}?secret=${secret}&issuer=${encodeURIComponent(shop)}`
      return Response.json({ secret, url })
    },
  },
  {
    path: '/:id/two-step/confirm',
    method: 'post',
    handler: async (req) => {
      const t = target(req)
      if (t instanceof Response) return t
      if (await twoStepOf(req.payload, t.id)) return fail('Вхід із кодом уже увімкнено.', 409)
      const body = await jsonBody(req)
      const secret = str(body.secret, 32)
      const step =
        secret && SECRET_SHAPE.test(secret)
          ? matchStep(secret, (str(body.code, 20) ?? '').replace(/\s/g, ''))
          : null
      if (!secret || !step) return fail(CODE_REFUSED.wrong)
      const tries = `two-step:password:${t.id}`
      if (!rateAllowed(tries, 6, 10 * 60_000))
        return fail('Забагато спроб. Спробуйте за 10 хвилин.', 429)
      rateHit(tries, 10 * 60_000)
      const password = typeof body.password === 'string' ? body.password : ''
      const right = await req.payload
        .login({ collection: 'users', data: { email: t.email, password }, depth: 0 })
        .then(() => true)
        .catch(() => false)
      if (!right) return fail('Пароль не підходить.')
      rateClear(tries)
      const { codes, hashes } = spareCodes(t.id)
      await saveTwoStep(req.payload, t.id, {
        secret: req.payload.encrypt(secret),
        at: new Date().toISOString(),
        step,
        spare: hashes,
      })
      await keepOnlyThisDevice(req, t.id)
      await tellOwner(
        req.payload,
        t.email,
        'Вхід із кодом увімкнено',
        'Тепер після пароля адмінка магазину просить код із застосунку на телефоні. Якщо це зробили не ви, напишіть власнику магазину.',
      )
      return Response.json({ ok: true, codes })
    },
  },
  {
    path: '/:id/two-step/spare',
    method: 'post',
    handler: async (req) => {
      const t = target(req)
      if (t instanceof Response) return t
      if (!(await twoStepOf(req.payload, t.id))) return fail('Вхід із кодом вимкнено.', 409)
      const { codes, hashes } = spareCodes(t.id)
      const code = str((await jsonBody(req)).code, 40) ?? ''
      const r = await spendCode(req.payload, t.id, code, (now) => ({ ...now, spare: hashes }))
      if (r !== 'ok') return fail(CODE_REFUSED[r], r === 'wrong' ? 400 : 429)
      return Response.json({ ok: true, codes })
    },
  },
  {
    path: '/:id/two-step/off',
    method: 'post',
    handler: async (req) => {
      const t = target(req, true)
      if (t instanceof Response) return t
      if (!(await twoStepOf(req.payload, t.id))) return Response.json({ ok: true })
      if (t.own) {
        const code = str((await jsonBody(req)).code, 40) ?? ''
        const r = await spendCode(req.payload, t.id, code, () => null)
        if (r !== 'ok') return fail(CODE_REFUSED[r], r === 'wrong' ? 400 : 429)
      } else await saveTwoStep(req.payload, t.id, null)
      const account = await req.payload.findByID({
        collection: 'users',
        id: t.id,
        depth: 0,
        overrideAccess: true,
        disableErrors: true,
      })
      if (account)
        await tellOwner(
          req.payload,
          account.email,
          'Вхід із кодом вимкнено',
          'Адмінка магазину знову впускає лише з паролем. Якщо це зробили не ви і не власник магазину, змініть пароль.',
        )
      return Response.json({ ok: true })
    },
  },
]
