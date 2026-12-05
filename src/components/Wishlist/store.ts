// Wishlist storage in the browser (localStorage `bh-wishlist`, per device), like the theme's saved-list:
// items { id, slug, title?, image? }, newest first, at most 100. Changes are announced with a
// `wishlist:change` window event and picked up from other tabs (storage event); when storage is blocked
// the list lives for this page only. `useWishlist()` is a React hook over it (useSyncExternalStore). For a
// logged-in buyer ./WishlistSync keeps it in step with the account copy (replaceWishlist). Types: lib/wishlist.
'use client'

import { useSyncExternalStore } from 'react'

import { WISHLIST_MAX as MAX, type WishlistItem } from '@/lib/wishlist'

export type { WishlistItem }

const KEY = 'bh-wishlist'
export const WISHLIST_EVENT = 'wishlist:change'
const EVENT = WISHLIST_EVENT
const EMPTY: WishlistItem[] = []

let memory: WishlistItem[] | null = null
let cache: { raw: string | null; items: WishlistItem[] } = { raw: null, items: EMPTY }

export function getWishlist(): WishlistItem[] {
  if (typeof window === 'undefined') return EMPTY
  let raw: string | null = null
  try {
    raw = localStorage.getItem(KEY)
  } catch {
    return memory ?? EMPTY
  }
  if (raw === cache.raw) return cache.items
  let items: WishlistItem[] = EMPTY
  try {
    const parsed = raw ? JSON.parse(raw) : []
    items = Array.isArray(parsed) ? parsed : EMPTY
  } catch {
    items = EMPTY
  }
  cache = { raw, items }
  return items
}

function save(items: WishlistItem[]) {
  memory = items
  try {
    localStorage.setItem(KEY, JSON.stringify(items))
  } catch {
    // storage blocked: `memory` keeps it for this page
  }
  window.dispatchEvent(new Event(EVENT))
}

const same = (a: WishlistItem, id: number | string) => String(a.id) === String(id)

export const inWishlist = (id: number | string) => getWishlist().some((i) => same(i, id))

/** Adds or removes the product; returns true when it was added. */
export function toggleWishlist(item: WishlistItem): boolean {
  const items = getWishlist()
  if (items.some((i) => same(i, item.id))) {
    save(items.filter((i) => !same(i, item.id)))
    return false
  }
  save([item, ...items].slice(0, MAX))
  return true
}

/** Puts a whole list in place (the account copy after login). */
export function replaceWishlist(items: WishlistItem[]) {
  save(items.slice(0, MAX))
}

export function removeFromWishlist(id: number | string) {
  save(getWishlist().filter((i) => !same(i, id)))
}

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

/** The saved items (empty during server rendering and the first client render). */
export function useWishlist(): WishlistItem[] {
  return useSyncExternalStore(subscribe, getWishlist, () => EMPTY)
}
