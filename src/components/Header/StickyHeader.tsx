// Sticky header that hides while scrolling down and slides back on scrolling up (the theme's sticky: scroll-up).
// It is `position: sticky`, so it keeps its own place in the page flow and nothing below jumps; only a
// transform moves it. Stays shown while the search panel is open (<html data-search-open>) or something
// inside has focus. A light shadow appears once the page is scrolled. Reduced-motion: no slide animation. Sets
// --sticky-top on <html> (the header's height + 16 px while it's shown) for sticky columns below it.
'use client'

import React, { useEffect, useRef, useState } from 'react'

import { cn } from '@/utilities/cn'

export function StickyHeader({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null)
  // Zero-height marker just above the header: where the header starts when it isn't stuck.
  const marker = useRef<HTMLDivElement>(null)
  const [hidden, setHidden] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    let last = window.scrollY
    let frame = 0
    const update = () => {
      frame = 0
      const y = window.scrollY
      const el = ref.current
      const height = el?.offsetHeight ?? 120
      const top = (marker.current?.getBoundingClientRect().top ?? 0) + y
      setScrolled(y > top + 1)
      const busy =
        document.documentElement.dataset.searchOpen !== undefined ||
        !!el?.contains(document.activeElement)
      if (y <= top + height || busy) setHidden(false)
      else if (y > last + 6) setHidden(true)
      else if (y < last - 6) setHidden(false)
      last = y
    }
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (frame) window.cancelAnimationFrame(frame)
    }
  }, [])

  // Sticky things below (the catalogue's filter column) stand under the header while it's shown: --sticky-top
  useEffect(() => {
    const root = document.documentElement
    const shown = scrolled && !hidden
    root.style.setProperty('--sticky-top', shown ? `${(ref.current?.offsetHeight ?? 0) + 16}px` : '24px')
  }, [hidden, scrolled])

  return (
    <>
      <div ref={marker} aria-hidden />
      <header
        ref={ref}
        className={cn(
          'sticky top-0 z-30 bg-background transition-[transform,box-shadow] duration-300 motion-reduce:transition-none',
          hidden && '-translate-y-full',
          scrolled && !hidden && 'shadow-[0_6px_20px_-12px_rgb(0_0_0/0.25)]',
        )}
        onFocusCapture={() => setHidden(false)}
      >
        {children}
      </header>
    </>
  )
}
