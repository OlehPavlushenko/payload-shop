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
  const [loading, setLoading] = useState(false)
  const q = query.trim()

  useEffect(() => {
    if (!active || start) return
    let alive = true
    loadStart().then((d) => alive && d && setStart(d))
    return () => {
      alive = false
    }
  }, [active, start])

  useEffect(() => {
    if (!active || !q) {
      setLoading(false)
      return
    }
    const ctrl = new AbortController()
    setLoading(true)
    const timer = window.setTimeout(() => {
      fetch(`/next/search?q=${encodeURIComponent(q)}`, { signal: ctrl.signal })
        .then((r) => (r.ok ? (r.json() as Promise<SearchLive>) : null))
        .then((d) => {
          if (d) setLive(d)
          setLoading(false)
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
