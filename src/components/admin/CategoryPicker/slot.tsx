'use client'
// Where «Бренд / Категорії / Підбірки» (./index.tsx) show on phones and tablets: up to 1024 px Payload puts the sidebar
// after the whole form, so the picker moves (a React portal — same component, same `categories` value) into this
// slot, a ui field in «Основне» right after the price row (collections/Products «categoriesHere»). The slot element is
// shared through a tiny store (useCategorySlot). Client component.
import React, { useCallback, useSyncExternalStore } from 'react'

let slot: HTMLElement | null = null
const listeners = new Set<() => void>()
const setSlot = (el: HTMLElement | null) => {
  slot = el
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

const NARROW = '(max-width: 1024px)'
const onNarrow = (cb: () => void) => {
  const m = window.matchMedia(NARROW)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}

/** The slot to portal into on a narrow screen, else null (the picker stays in the sidebar). */
export function useCategorySlot(): HTMLElement | null {
  const el = useSyncExternalStore(
    subscribe,
    () => slot,
    () => null,
  )
  const narrow = useSyncExternalStore(
    onNarrow,
    () => window.matchMedia(NARROW).matches,
    () => false,
  )
  return narrow ? el : null
}

/** The ui field: an empty box the picker fills on phones and tablets (hidden when empty). */
export function CategorySlot() {
  const ref = useCallback((el: HTMLDivElement | null) => setSlot(el), [])
  return <div className="cat-picker-slot" ref={ref} />
}
