// Data for the search panel, from GET /next/search: the start state (fetched once per page load, when the
// panel first opens) and live results for the typed query (debounced 250 ms, older requests aborted, the
// previous results stay on screen while the next ones load so nothing jumps). Browser-only React hook.
'use client'

import { useEffect, useState } from 'react'

import type { ProductCardData } from '@/components/ProductCard'

export type SearchStart = {
  quickLinks: { label: string; url: string }[]
  productsHeading: string
  productsHref: string
  products: ProductCardData[]
  categoriesHeading: string
  categories: { id: number; title: string; slug: string }[]
}

export type SearchLive = {
  q: string
  total: number
  products: ProductCardData[]
  categories: { id: number; title: string; slug: string }[]
  suggestions: string[]
  /** The /search page will ask the AI for this query («Розумний пошук», lib/ai/search.server) */
  smart?: boolean
  /** Nothing matched `q`: these are the results for this corrected query (lib/search/fuzzy.server). */
  corrected?: string | null
}

let startCache: Promise<SearchStart | null> | null = null
const loadStart = () =>
  (startCache ??= fetch('/next/search')
    .then((r) => (r.ok ? (r.json() as Promise<SearchStart>) : null))
    .catch(() => {
      startCache = null
      return null
    }))

export function useSearchData(query: string, active: boolean) {
  const [start, setStart] = useState<SearchStart | null>(null)
  const [live, setLive] = useState<SearchLive | null>(null)
  // The query whose answer came last: loading while the typed one isn't it
  const [doneQ, setDoneQ] = useState<string | null>(null)
  const q = query.trim()
  const loading = active && !!q && doneQ !== q

  useEffect(() => {
    if (!active || start) return
    let alive = true
    void loadStart().then((d) => alive && d && setStart(d))
    return () => {
      alive = false
    }
  }, [active, start])

  useEffect(() => {
    if (!active || !q) return
    const ctrl = new AbortController()
    const timer = window.setTimeout(() => {
      fetch(`/next/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? (r.json() as Promise<SearchLive>) : null))
        .then((d) => {
          if (d) setLive(d)
          setDoneQ(q)
        })
        .catch(() => {})
    }, 250)
    return () => {
      ctrl.abort()
      window.clearTimeout(timer)
    }
  }, [q, active])

  return { start, live: q && live ? live : null, loading }
}
