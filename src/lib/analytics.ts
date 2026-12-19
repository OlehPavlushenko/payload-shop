// Interest events from the storefront (browser): track('view', productId) etc. Each event counts once per visitor
// session (sessionStorage «bh-seen»), and the first product view / cart add of a session also counts on the store
// funnel (anyView / anyCart). Events are batched for a moment and sent with navigator.sendBeacon to /next/track.
// No personal data. A/B tests (lib/ab): trackAb counts a test's visitor once a session, and the first cart add /
// checkout of a session also counts for every test the visitor saw (cookie bh-abx). Plain TypeScript, browser only.
type Type = 'visit' | 'view' | 'wishlist' | 'cart' | 'checkout'

import { ABX_COOKIE, cookieOf, parseExposed } from './ab'
import { inBuilderFrame } from '@/utilities/builderFrame'

const queue: { type: string; product?: number; test?: number; v?: string; step?: string }[] = []
let timer: number | null = null

function seen(id: string) {
  try {
    const s = new Set<string>(JSON.parse(sessionStorage.getItem('bh-seen') || '[]'))
    if (s.has(id)) return true
    s.add(id)
    sessionStorage.setItem('bh-seen', JSON.stringify([...s].slice(-300)))
    return false
  } catch {
    return false
  }
}

function flush() {
  timer = null
  if (!queue.length) return
  const body = JSON.stringify({ events: queue.splice(0, 20) })
  try {
    if (!navigator.sendBeacon?.('/next/track', new Blob([body], { type: 'application/json' }))) {
      void fetch('/next/track', {
        method: 'POST',
        body,
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
      })
    }
  } catch {
    // not counted
  }
}

export function track(type: Type, product?: number | null) {
  // The owner's looks in the admin's page builder frame are not visits
  if (typeof window === 'undefined' || inBuilderFrame()) return
  if (seen(`${type}:${product ?? ''}`)) return
  queue.push({ type, ...(product ? { product } : {}) })
  if (type === 'view' && !seen('anyView')) queue.push({ type: 'anyView' })
  if (type === 'cart' && !seen('anyCart')) queue.push({ type: 'anyCart' })
  if (type === 'cart' || type === 'checkout') {
    for (const [test, v] of parseExposed(cookieOf(document.cookie, ABX_COOKIE))) {
      if (!seen(`ab:${test}:${type}`)) queue.push({ type: 'ab', test, v, step: type })
    }
  }
  if (!timer) timer = window.setTimeout(flush, 800)
}

/** A visitor saw a page of a running A/B test (components/AbTrack): counted once a session per test. */
export function trackAb(test: number, v: 'a' | 'b') {
  if (typeof window === 'undefined' || inBuilderFrame() || seen(`ab:${test}:view`)) return
  queue.push({ type: 'ab', test, v, step: 'view' })
  if (!timer) timer = window.setTimeout(flush, 800)
}
