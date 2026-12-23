// GET /next/auth/google?redirect=/path — «Увійти через Google»: sends the buyer to Google and keeps this visit's one-time
// secrets in a short HttpOnly cookie for the way back (./callback). Changes nothing in the shop. Off without the keys
// (lib/googleLogin.server googleLoginOn).
import type { NextRequest } from 'next/server'
import { getSafeRedirect } from 'payload/shared'

import { originOf } from '@/lib/checkout/origin'
import { GOOGLE_COOKIE, googleCookie, toLogin } from '@/lib/googleCookie'
import { googleLoginOn, startGoogle } from '@/lib/googleLogin.server'
import { ipOf, rateLimit } from '@/lib/http.server'

export async function GET(req: NextRequest): Promise<Response> {
  const origin = originOf(req)
  if (!googleLoginOn()) return toLogin(origin, 'Вхід через Google зараз вимкнений.')
  if (!rateLimit(`google:${ipOf(req)}`, 30, 10 * 60_000))
    return toLogin(origin, 'Забагато спроб. Спробуйте за 10 хвилин.')
  const back = getSafeRedirect({
    fallbackTo: '/account',
    redirectTo: req.nextUrl.searchParams.get('redirect') ?? '',
  })
  const { url, pending } = startGoogle(origin, back)
  const value = Buffer.from(JSON.stringify(pending)).toString('base64url')
  return new Response(null, {
    status: 302,
    headers: {
      Location: url,
      'Cache-Control': 'no-store',
      'Set-Cookie': googleCookie(`${GOOGLE_COOKIE}=${value}`, 600, origin),
    },
  })
}
