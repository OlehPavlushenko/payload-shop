// The site's own origin for a request (behind a proxy too: x-forwarded-proto / x-forwarded-host), for
// same-origin checks and the WayForPay return URLs. Uses next/server's NextRequest type.
import type { NextRequest } from 'next/server'

export function originOf(req: NextRequest) {
  const proto = req.headers.get('x-forwarded-proto') ?? req.nextUrl.protocol.replace(':', '')
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? req.nextUrl.host
  return `${proto}://${host}`
}
