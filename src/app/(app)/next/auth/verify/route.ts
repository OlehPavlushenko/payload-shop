// POST /next/auth/verify { token, password, fresh } — the end of the «Підтвердіть пошту» letter (/verify-email): confirms the
// address, moves the buyer's guest orders into the cabinet and signs them in. The link alone is not enough: anyone can
// register someone else's address, and its owner opening the letter must not confirm an account whose password a
// stranger knows. So either the account's own password is typed, or (fresh) the address's owner sets a new one, which
// also closes every other session. Answers { ok, user, linked } with the login cookie, or { ok: false, message }.
// Payload Local API (login, update), lib/linkGuestOrders.server, lib/http.server.
import { AuthenticationError, getPayload, LockedAuth, UnverifiedEmail } from 'payload'
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { generatePayloadCookie } from 'payload/shared'

import { isStaff } from '@/access/roles'
import { fail } from '@/lib/api.server'
import { ipOf, rateLimit, sameOrigin } from '@/lib/http.server'
import { linkGuestOrders } from '@/lib/linkGuestOrders.server'
import { PASSWORD_MIN } from '@/lib/publicLimits.server'

export async function POST(req: NextRequest): Promise<Response> {
  if (!sameOrigin(req)) return fail('Доступ заборонено', 403)
  if (!rateLimit(`verify:${ipOf(req)}`, 15, 10 * 60_000))
    return fail('Забагато спроб. Спробуйте за 10 хвилин.', 429)
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>
  const token = typeof b.token === 'string' ? b.token.slice(0, 100) : ''
  const password = typeof b.password === 'string' ? b.password.slice(0, 200) : ''
  const fresh = b.fresh === true
  if (!token) return fail('Посилання неправильне.', 400)
  if (!password.trim()) return fail('Введіть пароль.', 400)
  if (fresh && password.length < PASSWORD_MIN)
    return fail(`Щонайменше ${PASSWORD_MIN} символів.`, 400)

  const payload = await getPayload({ config: configPromise })
  const { docs } = await payload.find({
    collection: 'users',
    where: { _verificationToken: { equals: token } } as never,
    limit: 1,
    depth: 0,
    overrideAccess: true,
    showHiddenFields: true,
  })
  const user = docs[0]
  if (!user || isStaff(user)) return fail('Посилання вже використане або неправильне.', 404)

  if (!fresh) {
    // Payload checks the password first and only then says «unconfirmed»: that answer means the password is right
    const right = await payload
      .login({ collection: 'users', data: { email: user.email, password }, depth: 0 })
      .then(() => true)
      .catch((e: unknown) => {
        if (e instanceof UnverifiedEmail) return true
        if (e instanceof LockedAuth) return null
        if (e instanceof AuthenticationError) return false
        throw e
      })
    if (right === null)
      return fail('Забагато спроб. Задайте новий пароль або спробуйте за 10 хвилин.', 429)
    if (!right) return fail('Пароль не підходить. Не пам’ятаєте — задайте новий.', 400)
  }
  await payload.update({
    collection: 'users',
    id: user.id,
    depth: 0,
    overrideAccess: true,
    data: {
      _verified: true,
      _verificationToken: null,
      // A reset link asked for while the account had another e-mail would still open it
      resetPasswordToken: null,
      resetPasswordExpiration: null,
      ...(fresh ? { password, sessions: [], loginAttempts: 0, lockUntil: null } : {}),
    } as never,
  })
  const linked = await linkGuestOrders(payload, user)
  const r = await payload.login({
    collection: 'users',
    data: { email: user.email, password },
    depth: 0,
  })
  const res = Response.json({ ok: true, user: r.user, linked })
  if (r.token)
    res.headers.append(
      'Set-Cookie',
      generatePayloadCookie({
        collectionAuthConfig: payload.collections.users.config.auth,
        cookiePrefix: payload.config.cookiePrefix,
        token: r.token,
      }),
    )
  return res
}
