// Floating corner buttons (the contact button bottom-right, the gift button bottom-left on phones) sit above any bar
// fixed to the bottom of the screen on their side — elements marked [data-floating-bottom] (the product's quick-buy
// bar, compare, bundle, article contents), counted only while position: fixed and visible. Returns how many px
// such a bar reaches up from the screen's bottom (0 when none) and whether the cookie banner is open (the buttons
// hide under it). Re-measured on scroll, resize, every 500 ms and on a new page (`key`). React hook.
'use client'

import { useEffect, useState, type RefObject } from 'react'

export function useFloatingLift(box: RefObject<HTMLElement | null>, side: 'left' | 'right', key: string) {
  const [lift, setLift] = useState(0)
  const [cookieOpen, setCookieOpen] = useState(false)
  useEffect(() => {
    let frame = 0
    const measure = () => {
      frame = 0
      const me = box.current?.getBoundingClientRect()
      let up = 0
      for (const el of document.querySelectorAll<HTMLElement>('[data-floating-bottom]')) {
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        if (cs.position !== 'fixed') continue
        const shown = cs.display !== 'none' && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05 && r.height > 0
        if (!shown || r.top >= window.innerHeight) continue
        // Only bars that reach our corner
        if (side === 'right' && r.right < (me ? me.left : window.innerWidth - 80)) continue
        if (side === 'left' && r.left > (me ? me.right : 80)) continue
        up = Math.max(up, window.innerHeight - r.top)
      }
      setLift(up)
      setCookieOpen(!!document.querySelector('[data-section=cookie-banner]'))
    }
    const later = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    const tick = window.setInterval(later, 500)
    window.addEventListener('scroll', later, { passive: true })
    window.addEventListener('resize', later)
    return () => {
      window.clearInterval(tick)
      window.removeEventListener('scroll', later)
      window.removeEventListener('resize', later)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [box, side, key])
  return { lift, cookieOpen }
}
