// Product filters' counts: computed in the browser over the page's products, or (a big catalogue) the server's
// counts for the URL's selection plus /next/catalog/facets for other selections, asked once per query.
// Uses lib/filters.
'use client'

import { useEffect, useMemo, useState } from 'react'

import { countFacets, fromFacetCounts, toQuery, type Counts, type FacetCounts } from '@/lib/filters'

import { type FiltersData, type Sel } from './filtersState'

// ── Counts and chips ────────────────────────────────────────────────────────────────────────────────
/** Server counts already asked for, by query (a big catalogue; shared by the column, the sheet and the total). */
export const asked = new Map<string, Promise<Counts | null>>()
export function askCounts(url: string): Promise<Counts | null> {
  let p = asked.get(url)
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: FacetCounts | null) => (j ? fromFacetCounts(j) : null))
      .catch(() => null)
    if (asked.size > 60) asked.clear()
    asked.set(url, p)
    void p.then((c) => c === null && asked.delete(url))
  }
  return p
}

/** The counts under this selection, recounted when it changes: in the browser over the compact product list, or
 * (a big catalogue) the server's — the page's own for the URL's selection, else asked from countsUrl; the last
 * counts stay on screen until the new ones come (nothing jumps). */
export function useCounts(data: FiltersData, s: Sel): Counts {
  const local = useMemo(
    () => (data.products ? countFacets(data.products, s) : null),
    [data.products, s],
  )
  const own = useMemo(() => (data.counts ? fromFacetCounts(data.counts) : null), [data.counts])
  const query = toQuery(new URLSearchParams(), s)
  const mine = !local && own && query === (data.countsFor ?? '')
  const url =
    !local && !mine && data.countsUrl ? `${data.countsUrl}${query ? '&' + query : ''}` : null
  const [got, setGot] = useState<{ url: string; counts: Counts } | null>(null)
  useEffect(() => {
    if (!url) return
    let on = true
    const t = setTimeout(() => {
      void askCounts(url).then((c) => {
        if (on && c) setGot({ url, counts: c })
      })
    }, 120)
    return () => {
      on = false
      clearTimeout(t)
    }
  }, [url])
  if (local) return local
  if (mine) return own
  if (got && got.url === url) return got.counts
  return got?.counts ?? own ?? countFacets([], s)
}
