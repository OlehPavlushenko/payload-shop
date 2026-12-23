// Next.js proxy (the former middleware): sends the old /shop?category=<slug> to /catalog/<slug>, and applies the
// redirects a manager adds in the admin («Переадресації») —
// the list comes from /next/redirects and is kept for a minute, so a page view costs no database call. Admin, API,
// Next's own files and static files are never redirected. Shopify's fixed paths live in redirects.ts.
// While the shop is closed («Доступ до магазину»), every storefront page shows /coming-soon (a rewrite: the address
// stays) unless the browser has the signed `bh-preview` cookie (lib/storeAccess); the state comes from
// /next/store-access and is kept for 30 s. /admin, /api, /next/* (payment answers, tracking) and files stay open.
// «Режим демо» (hideFromSearch, same state): every storefront page answers with X-Robots-Tag: noindex, nofollow.
// The catalogue's unfiltered pages answer from ready HTML in memory (lib/pageCache; header X-Page-Cache: HIT / MISS).
// The admin's /admin/collections/products/create (Payload saves an empty draft the moment it opens) goes to the
// products list's «Новий товар» dialog (?new=1, components/admin/ProductsList/NewProduct).
// The read-only guest copy (lib/guest): a visitor without its cookie goes to the guest login, one with it gets the guest
// message for every /next/* request that writes; a normal shop only passes such a request on.
import { NextResponse, type NextRequest } from 'next/server'

import { GUEST_COOKIE, guestAnswer, guestMode, guestTarget } from '@/lib/guest'
import { cachedPage, cacheKey, isFill, pageCacheOn } from '@/lib/pageCache'
import { PREVIEW_COOKIE, previewToken, sameToken } from '@/lib/storeAccess'

type Map = Record<string, { to: string; permanent: boolean }>
let kept: { at: number; map: Map } = { at: 0, map: {} }
let loading: Promise<void> | null = null

// The app itself for the proxy's own reads: the local port on a server (PORT, deploy/), never the request's Host
// (a forged Host must not make it read — and cache for everyone — another site's redirects or «closed» state)
const self = (req: NextRequest) =>
  process.env.PORT ? `http://127.0.0.1:${process.env.PORT}` : req.nextUrl.origin

async function load(origin: string) {
  try {
    const r = await fetch(`${origin}/next/redirects`, { cache: 'no-store' })
    if (r.ok) kept = { at: Date.now(), map: (await r.json()) as Map }
    else kept = { ...kept, at: Date.now() }
  } catch {
    kept = { ...kept, at: Date.now() }
  }
}

let access: { at: number; closed: boolean; hidden: boolean; version: string; token: string } = {
  at: 0,
  closed: false,
  hidden: false,
  version: '',
  token: '',
}
let accessLoading: Promise<void> | null = null

async function loadAccess(origin: string) {
  try {
    const r = await fetch(`${origin}/next/store-access`, { cache: 'no-store' })
    if (!r.ok) throw new Error(String(r.status))
    const s = (await r.json()) as { closed?: boolean; hideFromSearch?: boolean; version?: string }
    const version = String(s.version ?? '')
    const token =
      version === access.version && access.token ? access.token : await previewToken(version)
    access = { at: Date.now(), closed: !!s.closed, hidden: !!s.hideFromSearch, version, token }
  } catch {
    // Keep the last known state (open before the first answer) and try again in 30 s
    access = { ...access, at: Date.now() }
  }
}

export async function proxy(req: NextRequest) {
  if (req.nextUrl.pathname === '/admin/collections/products/create')
    return NextResponse.redirect(new URL('/admin/collections/products?new=1', req.url))
  if (req.nextUrl.pathname.startsWith('/next/')) return guestAnswer(req) ?? NextResponse.next()
  // Files (images, scripts, robots.txt…) are never redirected; old shops' page addresses (Prom «/p123-name.html»,
  // OpenCart «index.php») are pages, so they may be
  if (
    /\.[a-z0-9]+$/i.test(req.nextUrl.pathname) &&
    !/\.(html?|php|aspx?)$/i.test(req.nextUrl.pathname)
  )
    return NextResponse.next()
  if (guestMode() && !isFill(req)) {
    if (!req.cookies.has(GUEST_COOKIE)) {
      // The page asked for opens right after the button (a link to one product)
      const login = new URL('/admin/login', req.url)
      const to = guestTarget(req.nextUrl.pathname + req.nextUrl.search)
      if (to && to !== '/') login.searchParams.set('to', to)
      return NextResponse.redirect(login)
    }
    const refused = guestAnswer(req)
    if (refused) return refused
  }
  // «Скоро відкриття»: the page itself is always reachable
  if (req.nextUrl.pathname === '/coming-soon') return NextResponse.next()
  if (Date.now() - access.at > 30_000) {
    accessLoading ??= loadAccess(self(req)).finally(() => (accessLoading = null))
    if (!access.at) await accessLoading
  }
  if (access.closed && !sameToken(req.cookies.get(PREVIEW_COOKIE)?.value, access.token)) {
    const res = NextResponse.rewrite(new URL('/coming-soon', req.url))
    res.headers.set('X-Robots-Tag', 'noindex')
    return res
  }
  // The old /shop?category=<slug> → /catalog/<slug> with the other filters (a brand's page then sends on to
  // /brands/<slug>); a real 308 before rendering, which search engines follow
  const category =
    req.nextUrl.pathname === '/shop' ? req.nextUrl.searchParams.get('category') : null
  if (category && /^[a-z0-9-]{1,80}$/.test(category)) {
    const to = req.nextUrl.clone()
    to.pathname = `/catalog/${category}`
    to.searchParams.delete('category')
    return NextResponse.redirect(to, 308)
  }
  if (Date.now() - kept.at > 60_000) {
    loading ??= load(self(req)).finally(() => (loading = null))
    if (!kept.at) await loading
  }
  const path = req.nextUrl.pathname.replace(/\/+$/, '') || '/'
  const hit = kept.map[path]
  if (hit) return NextResponse.redirect(new URL(hit.to, req.url), hit.permanent ? 301 : 302)
  // The page without filters: ready HTML (the same for everyone), rendered once and kept until something changes
  const key = pageCacheOn() && !isFill(req) ? cacheKey(req) : null
  const page = key && (await cachedPage(key, self(req), req.headers.get('user-agent') ?? ''))
  const res = page ? new NextResponse(page.body, { headers: page.headers }) : NextResponse.next()
  if (page) res.headers.set('X-Page-Cache', page.hit ? 'HIT' : 'MISS')
  if (access.hidden || guestMode()) res.headers.set('X-Robots-Tag', 'noindex, nofollow')
  return res
}

export const config = {
  matcher: [
    '/((?!admin|api|next|_next).*)',
    '/admin/collections/products/create',
    { source: '/next/:path*', has: [{ type: 'cookie', key: 'shop-guest' }] },
  ],
}
