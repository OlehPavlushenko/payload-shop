// When the promo popup or the spin wheel may open, like the theme's bh-promo-popup / bh-spin-wheel scripts:
// - triggers: after `delay` seconds, at `scroll` % of the page, or on exit intent (pointer leaves at the top),
//   whichever comes first;
// - one popup per visit (sessionStorage `bh-popup-shown`): promo and wheel alternate between visits;
// - not again for `days` after it was closed, never after the email was given (`bh-subscribed`) or a prize won;
// - never on cart/checkout/account pages (BLOCKED_PATHS, also used by the wheel's side button), never opens by itself
//   on a product or set builder page (AUTO_BLOCKED: the buyer is choosing there), nor while another
//   dialog (cart drawer, menu, the wheel's side panel) is open; while the cookie banner waits for an answer (and 15 s
//   after it was answered: not one overlay right after another), while the visitor
//   types (a field is focused) or the search panel is open it waits and tries again a few seconds later;
// - never once something went to the cart this visit (Cart/cartDrawer announceCartAdd sets sessionStorage `bh-carted`), and not while the
//   visitor is choosing on a product page (a click in the buy box within the last 20 s: it waits);
// - `?promo` / `?wheel` in the address opens it at once (to show it to someone).
// Browser-only React hook; storage access is wrapped, so blocked storage only means «show as new visitor».
'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

export type Triggers = {
  delay?: number | null
  scroll?: number | null
  days?: number | null
  exitIntent?: boolean | null
}

export const store = {
  get(key: string, session = false): string | null {
    try {
      return (session ? sessionStorage : localStorage).getItem(key)
    } catch {
      return null
    }
  },
  set(key: string, value: string, session = false) {
    try {
      ;(session ? sessionStorage : localStorage).setItem(key, value)
    } catch {
      // storage blocked: nothing to remember
    }
  },
}

export const SHOWN_KEY = 'bh-popup-shown'
export const SUBSCRIBED_KEY = 'bh-subscribed'
export const WHEEL_CODE_KEY = 'bh-wheel-code'

export const BLOCKED_PATHS = [
  '/checkout',
  '/cart',
  '/account',
  '/orders',
  '/login',
  '/create-account',
]
/** Pages where it never opens by itself and the wheel's side button stays away: choosing a product or a set. */
export const AUTO_BLOCKED = [...BLOCKED_PATHS, '/products', '/bundle']

const CARTED_KEY = 'bh-carted'
let lastChoice = 0
// When the cookie banner was last seen on screen
let bannerAt = 0
if (typeof window !== 'undefined') {
  // Answered before the first trigger looked at it: the pause starts from the answer
  document.addEventListener(
    'click',
    (e) => {
      if ((e.target as Element | null)?.closest?.('[data-section="cookie-banner"]'))
        bannerAt = Date.now()
    },
    true,
  )
  // Choosing a variant, quantity or plan on a product page
  document.addEventListener(
    'click',
    (e) => {
      // Choosing on a product page or with the catalogue's filters (column, sheet, chips): the popup waits
      if ((e.target as Element | null)?.closest?.('.product-main, [data-filter-ui]'))
        lastChoice = Date.now()
    },
    true,
  )
}

const otherDialogOpen = () =>
  !!document.querySelector('dialog[open], [role="dialog"][data-state="open"]')

// Typing somewhere or looking through the search panel: a popup now would take the focus away
const visitorBusy = () => {
  const a = document.activeElement as HTMLElement | null
  // The cookie banner still waits for an answer (two overlays at once would hide each other), or was just answered
  if (document.querySelector('[data-section="cookie-banner"]')) {
    bannerAt = Date.now()
    return true
  }
  if (Date.now() - bannerAt < 15_000) return true
  return (
    'searchOpen' in document.documentElement.dataset ||
    !!a?.closest('input, textarea, select, [contenteditable="true"]')
  )
}

/**
 * @param kind   'promo' | 'wheel' (the force parameter and the closed-at key `bh-<kind>-closed`)
 * @param blocked extra reason not to show (e.g. a prize already won)
 * @returns [open, setOpen, close] — close() remembers the time for the `days` pause.
 */
export function usePopupTrigger(
  kind: 'promo' | 'wheel',
  triggers: Triggers,
  enabled: boolean,
  blocked = false,
) {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const closedKey = `bh-${kind}-closed`

  useEffect(() => {
    if (!enabled) return
    if (new URLSearchParams(window.location.search).has(kind)) {
      const t = window.setTimeout(() => setOpen(true), 300)
      return () => window.clearTimeout(t)
    }
    if (AUTO_BLOCKED.some((p) => pathname.startsWith(p))) return
    const days = Number(triggers.days ?? 7)
    const closedAt = Number(store.get(closedKey) || 0)
    if (
      blocked ||
      store.get(SUBSCRIBED_KEY) ||
      store.get(SHOWN_KEY, true) ||
      Date.now() - closedAt < days * 864e5
    ) {
      return
    }

    let armed = true
    const cleanups: (() => void)[] = []
    const fire = () => {
      if (!armed) return
      // The other popup may have opened in the meantime (one per visit), or a drawer is open: wait for the next trigger.
      if (store.get(SHOWN_KEY, true)) {
        armed = false
        return
      }
      if (store.get(CARTED_KEY, true)) {
        armed = false
        return
      }
      if (otherDialogOpen()) return
      if (visitorBusy() || Date.now() - lastChoice < 20_000) {
        const t = window.setTimeout(fire, 4000)
        cleanups.push(() => window.clearTimeout(t))
        return
      }
      armed = false
      store.set(SHOWN_KEY, kind, true)
      setOpen(true)
    }
    const delay = Number(triggers.delay ?? 0)
    const depth = Number(triggers.scroll ?? 0)
    // Like the theme: with every trigger off, the delay (0 s) is the trigger.
    if (delay > 0 || (!depth && !triggers.exitIntent)) {
      const t = window.setTimeout(fire, delay * 1000)
      cleanups.push(() => window.clearTimeout(t))
    }
    if (depth > 0) {
      const onScroll = () => {
        const h = document.documentElement
        if (((h.scrollTop + window.innerHeight) / h.scrollHeight) * 100 >= depth) fire()
      }
      window.addEventListener('scroll', onScroll, { passive: true })
      cleanups.push(() => window.removeEventListener('scroll', onScroll))
    }
    if (triggers.exitIntent) {
      const onOut = (e: MouseEvent) => {
        if (!e.relatedTarget && e.clientY < 10) fire()
      }
      document.addEventListener('mouseout', onOut)
      cleanups.push(() => document.removeEventListener('mouseout', onOut))
    }
    return () => cleanups.forEach((c) => c())
    // pathname: a page change re-arms the triggers on the new page (unless one already showed this visit).
  }, [
    enabled,
    blocked,
    pathname,
    kind,
    closedKey,
    triggers.days,
    triggers.delay,
    triggers.scroll,
    triggers.exitIntent,
  ])

  const close = () => {
    setOpen(false)
    store.set(closedKey, String(Date.now()))
  }
  return { open, setOpen, close }
}
