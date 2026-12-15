// Products picked for comparison, in the browser (localStorage `bh-compare`, per device), like the wishlist store:
// items { id, slug, title, image }, at most 4. Changes are announced with a `compare:change` window event and
// picked up from other tabs; with storage blocked the list lives for this page only. `useCompare()` is a React
// hook over it (useSyncExternalStore).
'use client'

import { useSyncExternalStore } from 'react'

export type CompareItem = { id: number; slug: string; title: string; image?: string | null }

export const COMPARE_MAX = 4
const KEY = 'bh-compare'
const EVENT = 'compare:change'
const EMPTY: CompareItem[] = []

let memory: CompareItem[] | null = null
let cache: { raw: string | null; items: CompareItem[] } = { raw: null, items: EMPTY }

export function getCompare(): CompareItem[] {
  if (typeof window === 'undefined') return EMPTY
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    return memory ?? EMPTY
  }
  if (raw === cache.raw) return cache.items
  let items: CompareItem[] = EMPTY
  try {
    const parsed = raw ? JSON.parse(raw) : []
    items = Array.isArray(parsed) ? parsed.slice(0, COMPARE_MAX) : EMPTY
  } catch {
    items = EMPTY
  }
  cache = { raw, items }
  return items
}

function save(items: CompareItem[]) {
  memory = items
  try {
    localStorage.setItem(KEY, JSON.stringify(items))
  } catch {
    // storage blocked: `memory` keeps it for this page
  }
  window.dispatchEvent(new Event(EVENT))
}

/** Adds or removes; returns 'added', 'removed' or 'full' (already 4). */
export function toggleCompare(item: CompareItem): 'added' | 'removed' | 'full' {
  const items = getCompare()
  if (items.some((i) => i.id === item.id)) {
    save(items.filter((i) => i.id !== item.id))
    return 'removed'
  }
  if (items.length >= COMPARE_MAX) return 'full'
  save([...items, item])
  return 'added'
}

export const removeFromCompare = (id: number) => save(getCompare().filter((i) => i.id !== id))
export const clearCompare = () => save([])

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

/** The picked products (empty during server rendering and the first client render). */
export function useCompare(): CompareItem[] {
  return useSyncExternalStore(subscribe, getCompare, () => EMPTY)
}

export const compareHref = (items: { id: number }[]) =>
  `/compare?ids=${items.map((i) => i.id).join(',')}`
