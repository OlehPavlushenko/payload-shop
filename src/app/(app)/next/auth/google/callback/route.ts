// GET /next/auth/google/callback?code&state — back from Google: only for the visit that started in this browser (the cookie's
// state, used once), then lib/googleLogin.server checks Google's answer, finds or makes the buyer's account and signs
// them in. A refusal is told on the login page; anything unexpected is logged without the code.
import configPromise from '@payload-config'
import type { NextRequest } from 'next/server'
import { getPayload } from 'payload'
import { getSafeRedirect } from 'payload/shared'

import { originOf } from '@/lib/checkout/origin'
import { GOOGLE_COOKIE, googleCookie, toLogin } from '@/lib/googleCookie'
import {
  accountFor,
  googleClaims,
  googleLoginOn,
  GoogleRefusal,
  loginCookie,
  type Pending,
} from '@/lib/googleLogin.server'
import { ipOf, rateLimit, timingSafeEqualStr } from '@/lib/http.server'

const pendingOf = (raw: string | undefined): Partial<Pending> => {
  try {
    return JSON.parse(Buffer.from(raw ?? '', 'base64url').toString()) as Partial<Pending>
  } catch {
    return {}
  }
}

export async function GET(req: NextRequest): Promise<Response> {
  const origin = originOf(req)
  const used = googleCookie(`${GOOGLE_COOKIE}=`, 0, origin)
  const refuse = (message: string) => toLogin(origin, message, used)
  if (!googleLoginOn()) return refuse('Вхід через Google зараз вимкнений.')
  if (!rateLimit(`google-back:${ipOf(req)}`, 30, 10 * 60_000))
    return refuse('Забагато спроб. Спробуйте за 10 хвилин.')

  const q = req.nextUrl.searchParams
  const p = pendingOf(req.cookies.get(GOOGLE_COOKIE)?.value)
  if (!p.state || !p.nonce || !p.verifier || !timingSafeEqualStr(q.get('state'), p.state))
    return refuse('Вхід через Google не завершено. Спробуйте ще раз.')
  const code = q.get('code')
  // «Скасувати» at Google
  if (!code) return refuse('Вхід через Google скасовано.')

  const payload = await getPayload({ config: configPromise })
  try {
    const claims = await googleClaims(code, { nonce: p.nonce, verifier: p.verifier }, origin)
    const user = await accountFor(payload, claims)
    // Before the session is made; URL encodes a Ukrainian ?q=, which a header can't carry as it is
    const back = new URL(
      getSafeRedirect({ fallbackTo: '/account', redirectTo: p.back ?? '' }),
      origin,
    ).href
    const cookie = await loginCookie(payload, user.id)
    const res = new Response(null, {
      status: 303,
      headers: { Location: back, 'Cache-Control': 'no-store' },
    })
    res.headers.append('Set-Cookie', used)
    res.headers.append('Set-Cookie', cookie)
    return res
  } catch (e) {
    if (e instanceof GoogleRefusal) return refuse(e.message)
    // Only the reason: jose's errors carry the buyer's name and e-mail
    const { name, message } = e as Error
    payload.logger.error({ reason: `${name}: ${message}`.slice(0, 200) }, 'google login failed')
    return refuse('Не вдалося увійти через Google. Спробуйте ще раз або увійдіть з паролем.')
  }
}
