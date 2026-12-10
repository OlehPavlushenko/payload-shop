'use client'
// Top loading bar for page changes: a link click inside the shop starts a thin bar in the theme's colour (after
// 120 ms, so instant changes don't flash), it creeps while the next page is on its way and finishes when the URL
// changes (Next's pushState / replaceState, back / forward) — so a buyer always sees that the click was taken.
// Fixed overlay: no layout shift. Uses only browser APIs; mounted once in app/(app)/layout.tsx.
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

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
      const a = (e.target as Element | null)?.closest?.('a')
      if (!a || !a.href || a.target === '_blank' || a.hasAttribute('download')) return
      const to = new URL(a.href, location.href)
      if (to.origin !== location.origin || /^\/(api|admin|next)\//.test(to.pathname)) return
      if (to.pathname === location.pathname && to.search === location.search) return // same page or an #anchor
      start()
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
    history.pushState = function (...args) {
      push.apply(this, args)
      changed()
    }
    history.replaceState = function (...args) {
      replace.apply(this, args)
      changed()
    }
    window.addEventListener('popstate', changed)
    document.addEventListener('click', onClick)
    return () => {
      clear()
      history.pushState = push
      history.replaceState = replace
      window.removeEventListener('popstate', changed)
      document.removeEventListener('click', onClick)
    }
  }, [])

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-x-0 top-0 z-[2147483000] h-[3px]"
      style={{ opacity: phase === 'idle' ? 0 : 1, transition: phase === 'done' ? 'opacity 250ms 100ms' : 'none' }}
    >
      <div
        className="h-full bg-primary shadow-[0_0_8px_var(--primary)]"
        style={{ width: `${width}%`, transition: phase === 'idle' ? 'none' : 'width 400ms ease-out' }}
      />
    </div>
  )
}
