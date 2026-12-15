// /next/store-access — the «Скоро відкриття» switch for src/proxy.ts and the password form on /coming-soon.
// GET: { closed, hideFromSearch, version } (the proxy caches it ~30 s; the version is a hash, not the password).
// POST { password }: a right password sets the signed httpOnly cookie `bh-preview` (lib/storeAccess) for 30 days;
// wrong → 401 «Невірний пароль». 8 tries per 10 minutes per IP (lib/http.server rateLimit), same-origin only,
// timing-safe compare. Uses lib/storeAccess.server (Local API).
import type { NextRequest } from 'next/server'

import { ipOf, rateLimit, sameOrigin, timingSafeEqualStr } from '@/lib/http.server'
import { previewCookie } from '@/lib/storeAccess'
import { getStoreAccess } from '@/lib/storeAccess.server'

export const dynamic = 'force-dynamic'

export async function GET(): Promise<Response> {
  const s = await getStoreAccess()
  return Response.json(
    { closed: s.closed, hideFromSearch: s.hideFromSearch, version: s.version },
    { headers: { 'Cache-Control': 'no-store' } },
  )
}

export async function POST(req: NextRequest): Promise<Response> {
  if (!sameOrigin(req)) return Response.json({ ok: false }, { status: 403 })
  if (!rateLimit(`store-access:${ipOf(req)}`, 8, 10 * 60_000)) {
    return Response.json(
      { ok: false, message: 'Забагато спроб. Спробуйте за кілька хвилин.' },
      { status: 429 },
    )
  }
  const body = (await req.json().catch(() => null)) as { password?: unknown } | null
  const given = typeof body?.password === 'string' ? body.password.trim() : ''
  const s = await getStoreAccess()
  if (!s.password || !given || !timingSafeEqualStr(given, s.password)) {
    return Response.json({ ok: false, message: 'Невірний пароль' }, { status: 401 })
  }
  const res = Response.json({ ok: true })
  res.headers.append('Set-Cookie', await previewCookie(s.version))
  return res
}
