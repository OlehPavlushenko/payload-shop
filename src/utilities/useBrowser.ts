// Small React hooks for values that live in the browser, read with useSyncExternalStore so the server render and
// hydration see a fixed "server" value and the browser's own value arrives right after, without an effect that
// sets state:
// - useMounted(): false on the server and during hydration, true afterwards;
// - useMediaQuery(query): whether a CSS media query matches (false on the server), follows changes;
// - useStored(key, area) / readStored / writeStored: a localStorage / sessionStorage string that re-renders every
//   reader in this tab when written through writeStored. A value written while the storage is blocked (private
//   mode, quota) is kept in memory for this page view, so the page behaves the same either way.
// Client-only behaviour; safe to import from server code (nothing runs at import).
import { useCallback, useSyncExternalStore } from 'react'

const noSubscribe = () => () => {}

/** false on the server and in the hydration render, true once the page runs in the browser. */
export function useMounted(): boolean {
  return useSyncExternalStore(
    noSubscribe,
    () => true,
    () => false,
  )
}

/** Whether `query` matches (e.g. '(min-width: 1024px)'); `server` is the value before the browser answers. */
export function useMediaQuery(query: string, server = false): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const mq = window.matchMedia(query)
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    },
    [query],
  )
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => server,
  )
}

// ── Browser storage ──────────────────────────────────────────────────────────────────────────────────

export type StorageArea = 'local' | 'session'

const memory: Record<StorageArea, Map<string, string | null>> = {
  local: new Map(),
  session: new Map(),
}
const listeners = new Set<() => void>()

const areaOf = (area: StorageArea): Storage =>
  area === 'session' ? window.sessionStorage : window.localStorage

/** The stored string (null when absent, blocked or on the server). */
export function readStored(key: string, area: StorageArea = 'local'): string | null {
  if (typeof window === 'undefined') return null
  const kept = memory[area]
  if (kept.has(key)) return kept.get(key) ?? null
  try {
    return areaOf(area).getItem(key)
  } catch {
    return null
  }
}

/** Store a string (null removes it) and re-render the components reading it. */
export function writeStored(key: string, value: string | null, area: StorageArea = 'local'): void {
  if (typeof window === 'undefined') return
  try {
    if (value === null) areaOf(area).removeItem(key)
    else areaOf(area).setItem(key, value)
    memory[area].delete(key)
  } catch {
    // storage blocked: kept for this page view
    memory[area].set(key, value)
  }
  for (const l of listeners) l()
}

const subscribeStored = (onChange: () => void) => {
  listeners.add(onChange)
  return () => {
    listeners.delete(onChange)
  }
}

/** A stored string that follows writeStored; null on the server and during hydration. */
export function useStored(key: string, area: StorageArea = 'local'): string | null {
  return useSyncExternalStore(
    subscribeStored,
    () => readStored(key, area),
    () => null,
  )
}
