// The buyer's bundle sets in the browser and their discount on the cart (client): the builders' rules from
// GET /next/bundles (fetched once per page load), the claims from localStorage (lib/bundles; updated on the
// CLAIMS_EVENT and in other tabs), and applyBundles over the cart lines. Browser-only React hook.
'use client'

import { useEffect, useMemo, useState } from 'react'

import {
  applyBundles,
  CLAIMS_EVENT,
  CLAIMS_KEY,
  readClaims,
  type BundleClaim,
  type BundleDef,
  type BundleLine,
} from '@/lib/bundles'

let defsOnce: Promise<BundleDef[]> | null = null
const loadDefs = () =>
  (defsOnce ??= fetch('/next/bundles')
    .then((r) => (r.ok ? (r.json() as Promise<BundleDef[]>) : []))
    .catch(() => {
      defsOnce = null
      return []
    }))

export function useBundleClaims() {
  const [claims, setClaims] = useState<BundleClaim[]>([])
  const [defs, setDefs] = useState<BundleDef[]>([])
  useEffect(() => {
    const read = () => setClaims(readClaims())
    read()
    const onStorage = (e: StorageEvent) => e.key === CLAIMS_KEY && read()
    window.addEventListener(CLAIMS_EVENT, read)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(CLAIMS_EVENT, read)
      window.removeEventListener('storage', onStorage)
    }
  }, [])
  useEffect(() => {
    if (!claims.length) return
    let alive = true
    void loadDefs().then((d) => alive && setDefs(d))
    return () => {
      alive = false
    }
  }, [claims.length])
  return { claims, defs }
}

/** The sets' discount on these cart lines, as the order will count it. */
export function useBundleDiscount(lines: BundleLine[]) {
  const { claims, defs } = useBundleClaims()
  const key = JSON.stringify(lines)
  return useMemo(() => {
    if (!claims.length || !defs.length)
      return { discount: 0, groups: [], partial: [], used: new Map<number, number>(), claims }
    return { ...applyBundles(defs, claims, lines), claims }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claims, defs, key])
}
