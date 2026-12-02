// Next.js proxy (the former middleware): sends the old /shop?category=<slug> to /catalog/<slug>, and applies the
// redirects a manager adds in the admin («Переадресації») —
// the list comes from /next/redirects and is kept for a minute, so a page view costs no database call. Admin, API,
// Next's own files and static files are never redirected. Shopify's fixed paths live in redirects.ts.
import { NextResponse, type NextRequest } from 'next/server'

type Map = Record<string, { to: string; permanent: boolean }>
let kept: { at: number; map: Map } = { at: 0, map: {} }
let loading: Promise<void> | null = null

async function load(origin: string) {
  try {
    const r = await fetch(`${origin}/next/redirects`, { cache: 'no-store' })
    if (r.ok) kept = { at: Date.now(), map: (await r.json()) as Map }
    else kept = { ...kept, at: Date.now() }
  } catch {
    kept = { ...kept, at: Date.now() }
  }
}

export async function proxy(req: NextRequest) {
  // Files (images, scripts, robots.txt…) are never redirected
  if (/\.[a-z0-9]+$/i.test(req.nextUrl.pathname)) return NextResponse.next()
  // The old /shop?category=<slug> → /catalog/<slug> with the other filters (a brand's page then sends on to
  // /brands/<slug>); a real 308 before rendering, which search engines follow
  const category = req.nextUrl.pathname === '/shop' ? req.nextUrl.searchParams.get('category') : null
  if (category && /^[a-z0-9-]{1,80}$/.test(category)) {
    const to = req.nextUrl.clone()
    to.pathname = `/catalog/${category}`
    to.searchParams.delete('category')
    return NextResponse.redirect(to, 308)
  }
  if (Date.now() - kept.at > 60_000) {
    loading ??= load(req.nextUrl.origin).finally(() => (loading = null))
    if (!kept.at) await loading
  }
  const path = req.nextUrl.pathname.replace(/\/+$/, '') || '/'
  const hit = kept.map[path]
  if (!hit) return NextResponse.next()
  return NextResponse.redirect(new URL(hit.to, req.url), hit.permanent ? 301 : 302)
}

export const config = {
  matcher: ['/((?!admin|api|next|_next).*)'],
}
