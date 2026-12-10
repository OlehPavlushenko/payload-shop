// The buyer's recent searches in the browser (localStorage `bh-recent-searches`, newest first, at most 6), shown
// as «Ви шукали» chips in the search panel (./PanelBody) with «Очистити». A query is remembered when it is
// submitted or a /search?q= link in the panel is followed (components/Search). useRecentSearches() is a hook over
// it (useSyncExternalStore); empty while rendering on the server. Also searchHref (the results page link).
'use client'

import { useSyncExternalStore } from 'react'

/** The results page of a query */
export const searchHref = (q: string) => `/search?q=${encodeURIComponent(q)}`

const KEY = 'bh-recent-searches'
const EVENT = 'recent-searches:change'
const MAX = 6
const EMPTY: string[] = []
let cache: { raw: string | null; items: string[] } = { raw: null, items: EMPTY }

function read(): string[] {
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    return EMPTY
  }
  if (raw === cache.raw) return cache.items
  let items = EMPTY
  try {
    const parsed = raw ? JSON.parse(raw) : []
    items = Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === 'string').slice(0, MAX)
      : EMPTY
  } catch {
    items = EMPTY
  }
  cache = { raw, items }
  return items
}

function write(items: string[]) {
  try {
    if (items.length) localStorage.setItem(KEY, JSON.stringify(items))
    else localStorage.removeItem(KEY)
  } catch {
    // storage blocked: nothing to remember
  }
  window.dispatchEvent(new Event(EVENT))
}

export function rememberSearch(q: string) {
  const term = q.trim().replace(/\s+/g, ' ').slice(0, 60)
  if (term.length < 2) return
  write([term, ...read().filter((t) => t.toLowerCase() !== term.toLowerCase())].slice(0, MAX))
}

export const clearRecentSearches = () => write([])

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) onChange()
  }
  window.addEventListener(EVENT, onChange)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(EVENT, onChange)
    window.removeEventListener('storage', onStorage)
  }
}

export function useRecentSearches(): string[] {
  return useSyncExternalStore(subscribe, read, () => EMPTY)
}
