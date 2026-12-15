// The site's own origin for a request (behind a proxy too: x-forwarded-proto / x-forwarded-host), for
// same-origin checks and the WayForPay return URLs. On a live shop (https NEXT_PUBLIC_SERVER_URL) that address. Uses next/server's NextRequest type.
import type { NextRequest } from 'next/server'

export function originOf(req: NextRequest) {
  // A live shop has its address set: never take it from the request's headers (they can be forged)
  const own = process.env.NEXT_PUBLIC_SERVER_URL ?? ''
  if (process.env.NODE_ENV === 'production' && own.startsWith('https://'))
    return own.replace(/\/+$/, '')
  const proto = req.headers.get('x-forwarded-proto') ?? req.nextUrl.protocol.replace(':', '')
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? req.nextUrl.host
  return `${proto}://${host}`
}
