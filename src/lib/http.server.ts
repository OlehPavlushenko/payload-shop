// Small helpers for the site's own routes (server only): the visitor's IP, the same-origin check, the admin check,
// an in-memory rate limit and a timing-safe string compare. The shop runs as ONE Node process (deploy/), so the
// limits live in memory; behind Caddy the client's address is the last X-Forwarded-For entry (Caddy overwrites
// what the client sent). Uses node:crypto and Payload's auth.
import { createHash, timingSafeEqual } from 'node:crypto'
import type { Payload } from 'payload'

type HeaderReq = { headers: Headers; url?: string; nextUrl?: { origin: string } }

/** The visitor's IP: the proxy's X-Forwarded-For (its last entry), else X-Real-IP, else «local». */
export function ipOf(req: HeaderReq): string {
  const xff = req.headers.get('x-forwarded-for')
  const last = xff?.split(',').map((s) => s.trim()).filter(Boolean).pop()
  return last || req.headers.get('x-real-ip')?.trim() || 'local'
}

/** The site's own origin (behind a proxy too: x-forwarded-proto / x-forwarded-host). */
function ownOrigin(req: HeaderReq) {
  const url = req.nextUrl?.origin ?? (req.url ? new URL(req.url).origin : '')
  const proto = req.headers.get('x-forwarded-proto') ?? (url ? new URL(url).protocol.replace(':', '') : 'http')
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? (url ? new URL(url).host : '')
  return `${proto}://${host}`
}

/** A browser request from another site is refused; requests without Origin (same-origin GET, curl) pass. */
export function sameOrigin(req: HeaderReq): boolean {
  const from = req.headers.get('origin')
  return !from || from === ownOrigin(req)
}

/** The signed-in admin for this request, or null. */
export async function requireAdmin(payload: Payload, req: { headers: Headers }) {
  const { user } = await payload.auth({ headers: req.headers }).catch(() => ({ user: null }))
  const roles = (user as { roles?: string[] | null } | null)?.roles
  return user && user.collection === 'users' && roles?.includes('admin') ? user : null
}

const hits = new Map<string, number[]>()
let sweptAt = 0

/** true while `key` made fewer than `n` calls in the last `ms`; each allowed call counts. */
export function rateLimit(key: string, n: number, ms: number): boolean {
  const now = Date.now()
  // Old keys go once a minute, so the map doesn't grow with every visitor ever seen
  if (now - sweptAt > 60_000) {
    sweptAt = now
    for (const [k, list] of hits) if (!list.length || now - list[list.length - 1] > 3600_000) hits.delete(k)
  }
  const list = (hits.get(key) ?? []).filter((t) => now - t < ms)
  if (list.length >= n) {
    hits.set(key, list)
    return false
  }
  list.push(now)
  hits.set(key, list)
  return true
}

/** Constant-time string equality (hashes first, so different lengths don't leak either). */
export function timingSafeEqualStr(a: unknown, b: unknown): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  const ha = createHash('sha256').update(a).digest()
  const hb = createHash('sha256').update(b).digest()
  return timingSafeEqual(ha, hb) && a.length === b.length
}
