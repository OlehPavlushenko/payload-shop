// Ready HTML of the unfiltered catalogue pages (/shop, /catalog/<slug>, /brands/<slug>) kept in memory and answered
// by src/proxy.ts. These pages read the filters from the address, so Next renders them on every request; without
// filters they are the same for everyone (cart, account, A/B variant and staff tools start in the browser). It is the
// page's own HTML, not another route, so the first filter click keeps the page as it is.
// - Only a browser opening a page (Sec-Fetch-Dest document / Accept text/html), with no query except ad tags (utm_*,
//   gclid…). Filters, clicks inside the shop (RSC), frames, crawlers and the draft preview go to Next as before.
// - One render at a time per page: visitors who come together wait for the same one.
// - Every change that drops Next's caches (lib/revalidate, /next/revalidate) drops these too; a render that began
//   before the change isn't kept. FRESH_MS covers changes made outside this process (scripts, dates of discounts).
// - The parts React streams after the skeleton are put in place first (lib/settleHtml): the page is drawn at once.
// - The store is on globalThis: the proxy and the app are separate bundles of one process. Capped by bytes.
// Off in dev and with PAGE_CACHE=0. No server-only imports: lib/revalidate and the proxy both read it.
import { settleHtml } from './settleHtml'

type Kept = { at: number; body: Uint8Array<ArrayBuffer> | null; headers: [string, string][] }
type Store = {
  pages: Map<string, Kept>
  loading: Map<string, Promise<Kept | null>>
  version: number
  bytes: number
  token: string
}

const FRESH_MS = 60_000
const MAX_BYTES = 40 * 1024 * 1024
const MAX_PAGES = 500
/** Marks the proxy's own read of a page (the value is random for each process, so nobody else can send it). */
export const FILL_HEADER = 'x-page-cache-fill'

const g = globalThis as typeof globalThis & {
  __pageCache?: Store
  /** lib/catalog/scope.server keptScope: the products behind the filters, kept 20 s */
  __catalogScopes?: Map<string, unknown>
}
const store = (): Store =>
  (g.__pageCache ??= {
    pages: new Map(),
    loading: new Map(),
    version: 0,
    bytes: 0,
    token: crypto.randomUUID(),
  })

const PATH = /^\/(shop|(catalog|brands)\/[a-z0-9-]{1,80})$/
const AD_TAG = /^(utm_[a-z_]+|gclid|gbraid|wbraid|gad_source|gad_campaignid|fbclid|ttclid|msclkid)$/
const ROBOT =
  /bot|crawl|spider|slurp|facebookexternal|meta-external|whatsapp|telegram|viber|mediapartners|google-|preview/i

type Request = {
  method: string
  headers: { get(name: string): string | null }
  cookies: { has(name: string): boolean }
  nextUrl: { pathname: string; searchParams: { keys(): Iterable<string> } }
}

/** The page's key when a ready copy may answer this request, else null. */
export function cacheKey(req: Request): string | null {
  if (req.method !== 'GET' || !PATH.test(req.nextUrl.pathname)) return null
  for (const k of req.nextUrl.searchParams.keys()) if (!AD_TAG.test(k)) return null
  const dest = req.headers.get('sec-fetch-dest')
  if (dest ? dest !== 'document' : !req.headers.get('accept')?.startsWith('text/html')) return null
  if (ROBOT.test(req.headers.get('user-agent') ?? '')) return null
  // Next draft mode (the theme editor's preview shows unpublished sections)
  if (req.cookies.has('__prerender_bypass')) return null
  return req.nextUrl.pathname
}

/** The proxy's own read of the page: let it through to Next. */
export const isFill = (req: Request) => req.headers.get(FILL_HEADER) === store().token

/** Forget every kept page (something the pages show has changed). */
export function dropPages() {
  const s = store()
  s.version++
  s.pages.clear()
  s.loading.clear()
  s.bytes = 0
  // else the next render would keep the old prices and stock in its filters
  g.__catalogScopes?.clear()
}

const SKIP =
  /^(content-encoding|content-length|transfer-encoding|connection|keep-alive|date|x-robots-tag)$/i

async function render(key: string, origin: string, userAgent: string): Promise<Kept | null> {
  const s = store()
  const version = s.version
  const res = await fetch(origin + key, {
    cache: 'no-store',
    redirect: 'manual',
    headers: { accept: 'text/html', 'user-agent': userAgent, [FILL_HEADER]: s.token },
    signal: AbortSignal.timeout(20_000),
  })
  // A redirect, a 404 or an error is Next's to answer; remembered as «not kept» so it isn't rendered twice each time
  const ok = res.status === 200 && !res.headers.has('set-cookie')
  const body = ok ? new Uint8Array(new TextEncoder().encode(settleHtml(await res.text()))) : null
  if (!ok) await res.body?.cancel()
  const kept: Kept = {
    at: Date.now(),
    body,
    headers: ok ? [...res.headers].filter(([k]) => !SKIP.test(k)) : [],
  }
  if (version !== s.version) return kept
  s.bytes += (body?.byteLength ?? 0) - (s.pages.get(key)?.body?.byteLength ?? 0)
  s.pages.delete(key)
  s.pages.set(key, kept)
  for (const [k, v] of s.pages) {
    if (s.bytes <= MAX_BYTES && s.pages.size <= MAX_PAGES) break
    s.pages.delete(k)
    s.bytes -= v.body?.byteLength ?? 0
  }
  return kept
}

/** The page's HTML: the kept copy or a fresh render shared by everyone waiting; null → let Next answer. */
export async function cachedPage(key: string, origin: string, userAgent: string) {
  const s = store()
  const hit = s.pages.get(key)
  if (hit && Date.now() - hit.at < FRESH_MS) return hit.body ? { ...hit, hit: true } : null
  let loading = s.loading.get(key)
  if (!loading) {
    loading = render(key, origin, userAgent)
      .catch(() => null)
      .finally(() => {
        if (s.loading.get(key) === loading) s.loading.delete(key)
      })
    s.loading.set(key, loading)
  }
  const page = await loading
  return page?.body ? { ...page, hit: false } : null
}

export const pageCacheOn = () =>
  process.env.NODE_ENV === 'production' && process.env.PAGE_CACHE !== '0'
