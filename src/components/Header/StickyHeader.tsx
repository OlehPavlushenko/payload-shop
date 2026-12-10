// Sticky header that hides while scrolling down and slides back on scrolling up (the theme's sticky: scroll-up).
// On desktop, where it has a menu row (nav «Головне меню»), scrolling down slides away only the top part (logo,
// search, account) and the menu row stays stuck — «compact» (data-compact on <header>, the row shows a small cart:
// ./CompactCart); scrolling up brings the whole header back. Phones (no menu row) hide it whole.
// It is `position: sticky`, so it keeps its own place in the page flow and nothing below jumps; only a
// transform moves it. Stays shown while the search panel is open (<html data-search-open>) or something
// inside has keyboard focus. Only the buyer's own scrolling (wheel, touch, keys, the scrollbar) hides or shows it: the browser
// restoring the scroll on reload or an anchor jump keeps the full header. A light shadow appears once the page is scrolled. Reduced-motion: no slide animation. Sets
// --sticky-top on <html> (the header's height + 16 px while it's shown) for sticky columns below it, and
// --header-visible (just the shown height) for the blog's reading line. SHOW_HEADER_EVENT brings it back (fly-to-cart).
// A new page (pathname change) shows it at once, without the slide: clicking a footer link with the header slid away
// made it slide in over the new page like a jump.
'use client'

import { usePathname } from 'next/navigation'
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react'

import { cn } from '@/utilities/cn'

export const SHOW_HEADER_EVENT = 'bh:show-header'

export function StickyHeader({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  // Zero-height marker just above the header: where the header starts when it isn't stuck.
  const marker = useRef<HTMLDivElement>(null)
  const [hidden, setHidden] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  // How far «hidden» slides it up: the part above the menu row (desktop), or null = all of it
  const [keepOffset, setKeepOffset] = useState<number | null>(null)
  // No slide for one frame: the header of a new page is simply there
  const [instant, setInstant] = useState(false)
  const pathname = usePathname()
  const firstPath = useRef(pathname)
  useLayoutEffect(() => {
    if (firstPath.current === pathname) return
    firstPath.current = pathname
    setInstant(true)
    setHidden(false)
    const id = window.setTimeout(() => setInstant(false), 350)
    return () => window.clearTimeout(id)
  }, [pathname])

  useEffect(() => {
    let last = window.scrollY
    let frame = 0
    // When the buyer last touched a scrolling input; scroll changes long after that are not theirs
    let input = 0
    const touched = () => {
      input = performance.now()
    }
    const inputs = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const
    inputs.forEach((t) => window.addEventListener(t, touched, { passive: true }))
    const update = () => {
      frame = 0
      const y = window.scrollY
      const el = ref.current
      const height = el?.offsetHeight ?? 120
      const top = (marker.current?.getBoundingClientRect().top ?? 0) + y
      setScrolled(y > top + 1)
      const nav = el?.querySelector<HTMLElement>('nav[aria-label="Головне меню"]')
      setKeepOffset(nav && nav.offsetParent !== null ? nav.offsetTop : null)
      const busy =
        document.documentElement.dataset.searchOpen !== undefined ||
        // keyboard focus only: a mouse click (or focus coming back after the cart drawer) doesn't pin it
        !!el?.querySelector(':focus-visible')
      // Momentum scrolling after the finger or wheel stops keeps counting as theirs (each frame renews it)
      const own = performance.now() - input < 1200
      if (own) touched()
      if (y <= top + height || busy) setHidden(false)
      else if (y > last + 6 && own) setHidden(true)
      // Scrolling up brings it back only when the buyer did it: the browser nudging the page by itself (scroll
      // anchoring while a slider or a lazy block changes) made the header jump in and out
      else if (y < last - 6 && own) setHidden(false)
      last = y
    }
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    // Cart/flyToCart asks for the header when its cart has slid away (phones: the whole header is hidden)
    const show = () => setHidden(false)
    window.addEventListener(SHOW_HEADER_EVENT, show)
    return () => {
      window.removeEventListener(SHOW_HEADER_EVENT, show)
      window.removeEventListener('scroll', onScroll)
      inputs.forEach((t) => window.removeEventListener(t, touched))
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])

  // Sticky things below (the catalogue's filter column) stand under the header while it's shown: --sticky-top
  useEffect(() => {
    const root = document.documentElement
    const height = ref.current?.offsetHeight ?? 0
    const visible = !scrolled ? 0 : !hidden ? height : keepOffset !== null ? height - keepOffset : 0
    root.style.setProperty('--sticky-top', visible ? `${visible + 16}px` : '24px')
    // The visible part of the header itself (the article reading line sits right under it)
    root.style.setProperty('--header-visible', `${visible}px`)
  }, [hidden, scrolled, keepOffset])

  const compact = hidden && keepOffset !== null

  return (
    <>
      <div ref={marker} aria-hidden />
      <header
        ref={ref}
        className={cn(
          'group/header sticky top-0 z-30 bg-background transition-[transform,box-shadow] duration-300 motion-reduce:transition-none',
          instant && 'transition-none',
          hidden && !compact && '-translate-y-full',
          scrolled && (!hidden || compact) && 'shadow-[0_6px_20px_-12px_rgb(0_0_0/0.25)]',
        )}
        data-compact={compact ? '' : undefined}
        style={compact ? { transform: `translateY(-${keepOffset}px)` } : undefined}
        onFocusCapture={(e) => {
          if (e.target instanceof HTMLElement && e.target.matches(':focus-visible'))
            setHidden(false)
        }}
      >
        {children}
      </header>
    </>
  )
}
