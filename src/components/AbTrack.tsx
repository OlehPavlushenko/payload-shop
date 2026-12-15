// A/B tests in the browser (client, app/(app)/layout.tsx; lib/ab): on every page the visitor opens — the first load
// and client navigation alike — the running tests of that page (or theme tests, every page) mark the visitor as
// exposed: cookie bh-abx («12b.15a», read by lib/analytics for cart / checkout and by /next/checkout for the order)
// and one «visitor» count a session (lib/analytics trackAb). The variant comes from the head script (window.__bhAb),
// else from the same hash of the bh-ab id. A variant forced with ?ab=12b (a manager's look) is never counted.
'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import { AB_COOKIE, ABX_COOKIE, abVariant, cookieOf, parseExposed, type AbLive } from '@/lib/ab'
import { trackAb } from '@/lib/analytics'

declare global {
  interface Window {
    __bhAb?: { id: string; v: Record<number, 'a' | 'b'>; forced: number }
  }
}

export function AbTrack({ tests }: { tests: AbLive[] }) {
  const pathname = usePathname()
  useEffect(() => {
    // Admin previews (the theme editor frame) show A and are never counted
    if (!tests.length || window.self !== window.top) return
    const id = window.__bhAb?.id || cookieOf(document.cookie, AB_COOKIE)
    if (!id) return
    const path = pathname.replace(/\/+$/, '') || '/'
    const live = new Set(tests.map((t) => t.i))
    // Only the tests still running are kept
    const exposed = new Map(
      parseExposed(cookieOf(document.cookie, ABX_COOKIE)).filter(([t]) => live.has(t)),
    )
    let changed = exposed.size !== parseExposed(cookieOf(document.cookie, ABX_COOKIE)).length
    for (const t of tests) {
      if (t.p && !t.p.includes(path)) continue
      if (window.__bhAb?.forced === t.i) continue
      const v = window.__bhAb?.v?.[t.i] ?? abVariant(id, t)
      if (exposed.get(t.i) !== v) {
        exposed.set(t.i, v)
        changed = true
      }
      trackAb(t.i, v)
    }
    if (changed) {
      const value = [...exposed]
        .slice(-8)
        .map(([t, v]) => `${t}${v}`)
        .join('.')
      document.cookie = `${ABX_COOKIE}=${value};path=/;max-age=${60 * 60 * 24 * 60};samesite=lax`
    }
  }, [pathname, tests])
  return null
}
