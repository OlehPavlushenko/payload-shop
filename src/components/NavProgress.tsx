'use client'
// Top loading bar for page changes: when Next asks the server for the next page (its RSC request: header «RSC», not a
// prefetch, not a server action — window.fetch is wrapped), a thin bar in the theme's colour appears after 120 ms (an
// instant change doesn't flash), creeps while the page is on its way and finishes when the URL changes (Next's
// pushState / replaceState, back / forward) or, for a refresh that keeps the URL, when the answer has fully arrived.
// Link clicks, router.push from code (search) and back / forward are all covered. A link click also starts it by
// itself (window click listener in the bubble phase): Next sends no new request when the page is already being
// prefetched, so the fetch alone missed those clicks. A click that doesn't navigate never starts it: a swipe on a
// slider stops the click before it reaches window, a button inside a card link is skipped, «Показати ще» is no
// link. A page that opens at once (prefetched) shows nothing: the bar waits 120 ms. Fixed overlay: no layout shift. Browser APIs only; mounted once in app/(app)/layout.tsx.
import { useEffect, useRef, useState } from 'react'

type Phase = 'idle' | 'loading' | 'done'

export function NavProgress() {
  const [phase, setPhase] = useState<Phase>('idle')
  const [width, setWidth] = useState(0)
  const timers = useRef<number[]>([])

  useEffect(() => {
    const clear = () => {
      timers.current.forEach((t) => window.clearTimeout(t))
      timers.current = []
    }
    const later = (fn: () => void, ms: number) => timers.current.push(window.setTimeout(fn, ms))
    let running = false
    let shown = false

    const start = () => {
      clear()
      running = true
      shown = false
      later(() => {
        if (!running) return
        shown = true
        setPhase('loading')
        setWidth(8)
        later(() => setWidth(35), 30)
        later(() => setWidth(60), 1200)
        later(() => setWidth(80), 4000)
        later(() => setWidth(90), 9000)
      }, 120)
      later(() => finish(), 20000) // never stuck if the page didn't change (an error, a download)
    }
    const cancel = () => {
      running = false
      clear()
      setPhase('idle')
      setWidth(0)
    }
    const finish = () => {
      if (!running) return
      running = false
      clear()
      if (!shown) return
      setWidth(100)
      setPhase('done')
      later(() => {
        setPhase('idle')
        setWidth(0)
      }, 350)
    }

    // Next's navigation request: header RSC: 1, without Next-Router-Prefetch / Next-Action
    const header = (
      init: RequestInit | undefined,
      input: RequestInfo | URL,
      name: string,
    ): string | null => {
      const h = init?.headers ?? (input instanceof Request ? input.headers : undefined)
      if (!h) return null
      if (h instanceof Headers) return h.get(name)
      if (Array.isArray(h))
        return h.find(([k]) => k.toLowerCase() === name.toLowerCase())?.[1] ?? null
      const key = Object.keys(h).find((k) => k.toLowerCase() === name.toLowerCase())
      return key ? (h as Record<string, string>)[key] : null
    }
    const realFetch = window.fetch
    // Page requests (prefetches too) on their way: a link click with none of them and no URL change didn't navigate
    let inFlight = 0
    window.fetch = function (input: RequestInfo | URL, init?: RequestInit) {
      const rsc = header(init, input, 'RSC') === '1' && !header(init, input, 'Next-Action')
      const nav = rsc && !header(init, input, 'Next-Router-Prefetch')
      const res = realFetch.call(this, input, init)
      if (rsc) {
        inFlight++
        void res
          .then((r) => r.clone().arrayBuffer())
          .catch(() => null)
          .then(() => inFlight--)
      }
      if (!nav) return res
      start()
      const urlAtStart = location.pathname + location.search
      // A refresh keeps the URL: finish once the whole answer is in (a navigation finishes earlier, on the URL change)
      void res
        .then((r) => r.clone().arrayBuffer())
        .catch(() => null)
        .then(() =>
          window.setTimeout(
            () => location.pathname + location.search === urlAtStart && finish(),
            300,
          ),
        )
      return res
    }

    // Next changes the URL when the new page is ready: that is the end of the wait
    const push = history.pushState
    const replace = history.replaceState
    let lastUrl = location.pathname + location.search
    const changed = () => {
      const now = location.pathname + location.search
      if (now !== lastUrl) {
        lastUrl = now
        finish()
      }
    }
    // Next calls these inside its useInsertionEffect, where a state update is an error: react a moment later
    history.pushState = function (...args) {
      push.apply(this, args)
      queueMicrotask(changed)
    }
    history.replaceState = function (...args) {
      replace.apply(this, args)
      queueMicrotask(changed)
    }
    window.addEventListener('popstate', changed)

    // A plain left click on a link to another page of this site (Next's Link or a full page load)
    const clicked = (e: MouseEvent) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const target = e.target instanceof Element ? e.target : null
      const a = target?.closest<HTMLAnchorElement>('a[href]')
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return
      // A control inside the link (compare, wishlist, quantity) does its own thing
      const control = target?.closest('button, input, select, textarea, label, [role=button]')
      if (control && a.contains(control)) return
      const url = new URL(a.href, location.href)
      if (url.origin !== location.origin) return
      if (url.pathname + url.search === location.pathname + location.search) return
      if (/^\/(admin|api|next)(\/|$)/.test(url.pathname)) return
      start()
      // Next's Link took it (default prevented): a navigation shows up as a page request or a URL change soon; a link
      // that only opened something (a dialog) shows neither, so the bar goes away
      if (e.defaultPrevented) {
        const at = location.pathname + location.search
        later(() => {
          if (!inFlight && location.pathname + location.search === at) cancel()
        }, 600)
      }
    }
    window.addEventListener('click', clicked)
    return () => {
      window.removeEventListener('click', clicked)
      clear()
      history.pushState = push
      history.replaceState = replace
      window.removeEventListener('popstate', changed)
      window.fetch = realFetch
    }
  }, [])

  return (
    <div
      aria-hidden
      data-nav-progress={phase}
      className="pointer-events-none fixed inset-x-0 top-0 z-2147483000 h-0.75"
      style={{
        opacity: phase === 'idle' ? 0 : 1,
        transition: phase === 'done' ? 'opacity 250ms 100ms' : 'none',
      }}
    >
      <div
        className="h-full bg-[linear-gradient(90deg,var(--primary),color-mix(in_oklab,var(--primary)_45%,white))] shadow-[0_0_10px_color-mix(in_oklab,var(--primary)_60%,white)]"
        style={{
          width: `${width}%`,
          transition: phase === 'idle' ? 'none' : 'width 400ms ease-out',
        }}
      />
    </div>
  )
}
