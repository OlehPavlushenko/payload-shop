// Small helpers for the site's own routes (server only): the visitor's IP, the same-origin check, the admin check,
// an in-memory rate limit (count every try, or check first and count only on success) and a timing-safe string
// compare. The shop runs as ONE Node process (deploy/), so the limits live in memory; behind Caddy the client's
// address is the last X-Forwarded-For entry (Caddy overwrites what the client sent); behind Cloudflare (BEHIND_CLOUDFLARE=1,
// deploy/README) that entry is Cloudflare's edge, so CF-Connecting-IP is used — only then, as a client could forge it.
// Uses node:crypto and Payload's auth.
import { createHash, timingSafeEqual } from 'node:crypto'
import type { Payload } from 'payload'

import { isStaff } from '@/access/roles'

type HeaderReq = { headers: Headers; url?: string; nextUrl?: { origin: string } }

/** The visitor's IP: CF-Connecting-IP behind Cloudflare, else the proxy's X-Forwarded-For (its last entry), else X-Real-IP, else «local». */
export function ipOf(req: HeaderReq): string {
  if (process.env.BEHIND_CLOUDFLARE === '1') {
    const cf = req.headers.get('cf-connecting-ip')?.trim()
    if (cf) return cf
  }
  const xff = req.headers.get('x-forwarded-for')
  const last = xff
    ?.split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .pop()
  return last || req.headers.get('x-real-ip')?.trim() || 'local'
}

/** The site's own origin (behind a proxy too: x-forwarded-proto / x-forwarded-host). */
function ownOrigin(req: HeaderReq) {
  const url = req.nextUrl?.origin ?? (req.url ? new URL(req.url).origin : '')
  const proto =
    req.headers.get('x-forwarded-proto') ?? (url ? new URL(url).protocol.replace(':', '') : 'http')
  const host =
    req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? (url ? new URL(url).host : '')
  return `${proto}://${host}`
}

/** A browser request from another site is refused; requests without Origin (same-origin GET, curl) pass. */
export function sameOrigin(req: HeaderReq): boolean {
  const from = req.headers.get('origin')
  return !from || from === ownOrigin(req)
}

/** The signed-in staff member (any admin role, access/roles) for this request, or null. */
export async function requireAdmin(payload: Payload, req: { headers: Headers }) {
  const { user } = await payload.auth({ headers: req.headers }).catch(() => ({ user: null }))
  return user && user.collection === 'users' && isStaff(user) ? user : null
}

const hits = new Map<string, { ms: number; list: number[] }>()
let sweptAt = 0

/** The calls `key` made in the last `ms` (the stored list: pushing to it counts a call). */
function recent(key: string, ms: number, now: number): number[] {
  // Old keys go once a minute (each after its own window), so the map doesn't grow with every visitor ever seen
  if (now - sweptAt > 60_000) {
    sweptAt = now
    for (const [k, h] of hits)
      if (!h.list.length || now - h.list[h.list.length - 1] > Math.max(h.ms, 3600_000))
        hits.delete(k)
  }
  const list = (hits.get(key)?.list ?? []).filter((t) => now - t < ms)
  hits.set(key, { ms, list })
  return list
}

/** true while `key` made fewer than `n` calls in the last `ms`; each allowed call counts. */
export function rateLimit(key: string, n: number, ms: number): boolean {
  const now = Date.now()
  const list = recent(key, ms, now)
  if (list.length >= n) return false
  list.push(now)
  return true
}

/** Only looks: would `key` still be allowed (fewer than `n` calls in the last `ms`)? Count a call with rateHit. */
export function rateAllowed(key: string, n: number, ms: number): boolean {
  return recent(key, ms, Date.now()).length < n
}

/** Counts a call for `key` (with its window `ms`), for limits checked first and counted only on success. */
export function rateHit(key: string, ms: number): void {
  const now = Date.now()
  recent(key, ms, now).push(now)
}

/** Constant-time string equality (hashes first, so different lengths don't leak either). */
export function timingSafeEqualStr(a: unknown, b: unknown): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false
  const ha = createHash('sha256').update(a).digest()
  const hb = createHash('sha256').update(b).digest()
  return timingSafeEqual(ha, hb) && a.length === b.length
}
