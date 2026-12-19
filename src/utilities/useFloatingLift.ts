// Floating corner buttons (the contact button bottom-right, the gift button bottom-left on phones) sit above any bar
// fixed to the bottom of the screen on their side — elements marked [data-floating-bottom] (the product's quick-buy
// bar, compare, bundle, article contents), counted only while position: fixed and visible — and above elements in the
// page marked [data-floating-dodge] while they are on screen (the footer bottom bar) from 1280 px: the buttons rise
// over it at the page end. Narrower, rising would cover the footer menu, so `atEnd` tells them to step aside (fade out)
// while that bar is on screen. Elements marked [data-floating-avoid] (the footer's social icons, the hero buttons, the story circles under the hero, the product price, variant options and quantity / plan tiles, the «Зібрати набір» buttons, the bundle builder's tile and panel buttons, «Разом вигідніше» «Додати…», the catalogue filter column, the quiz answers; ="box" — the bundle's «Ваш набір» panel — by its whole box) are never covered:
// while one is under a button, `atEnd` fades that button out too. Returns how many px
// such a bar reaches up from the screen's bottom (0 when none) and whether the cookie banner is open (the buttons
// hide under it). Re-measured on scroll, resize, a change of the page's height, every 500 ms and on a new page (`key`). React hook.
'use client'

import { useEffect, useState, type RefObject } from 'react'

export function useFloatingLift(
  box: RefObject<HTMLElement | null>,
  side: 'left' | 'right',
  key: string,
) {
  const [lift, setLift] = useState(0)
  const [cookieOpen, setCookieOpen] = useState(false)
  const [atEnd, setAtEnd] = useState(false)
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
        const shown =
          cs.display !== 'none' &&
          cs.visibility !== 'hidden' &&
          Number(cs.opacity) > 0.05 &&
          r.height > 0
        if (!shown || r.top >= window.innerHeight) continue
        // Only bars that reach our corner
        if (side === 'right' && r.right < (me ? me.left : window.innerWidth - 80)) continue
        if (side === 'left' && r.left > (me ? me.right : 80)) continue
        up = Math.max(up, window.innerHeight - r.top)
      }
      const wide = window.innerWidth >= 1280
      let end = false
      for (const el of document.querySelectorAll<HTMLElement>('[data-floating-dodge]')) {
        const r = el.getBoundingClientRect()
        if (r.height === 0 || r.top >= window.innerHeight || r.bottom <= 0) continue
        if (wide) up = Math.max(up, Math.min(window.innerHeight, window.innerHeight - r.top))
        else end = true
      }
      // Something that must stay clickable right under the button (it would cover it): step aside. Checked over
      // where the button is now and where the new lift puts it (it slides there), so a bar that lifts it onto
      // the product's options fades it too.
      // Not laid out (hidden under the cookie banner): stay aside, so it fades in only once measured clear
      if (me && !me.width) end = true
      else if (me && box.current) {
        let shift = 0
        try {
          shift = new DOMMatrixReadOnly(getComputedStyle(box.current).transform).m42
        } catch {}
        const target = me.top - shift - up
        const top = Math.min(me.top, target)
        const bottom = Math.max(me.bottom, target + me.height)
        // Sideways: its resting place (offsetLeft ignores the slide-in animation from the screen edge)
        const left = box.current.offsetLeft
        const right = left + box.current.offsetWidth
        // The controls inside a marked area count, not the area itself: a full-width footer grid would otherwise
        // hide the right-hand button too while only the left one covers a link
        const hits = (r: DOMRect) =>
          r.height > 0 && r.left < right && r.right > left && r.top < bottom && r.bottom > top
        // A control counts by what it shows (its text lines and icons), not its box: the footer's folded column
        // headings are full-width buttons with the words far left, and the button blinked over them while scrolling
        const range = document.createRange()
        const shows = (c: HTMLElement) => {
          range.selectNodeContents(c)
          const rects = [...range.getClientRects()]
          return rects.length ? rects.some(hits) : hits(c.getBoundingClientRect())
        }
        for (const el of document.querySelectorAll<HTMLElement>('[data-floating-avoid]')) {
          if (!hits(el.getBoundingClientRect())) continue
          // ="box": the whole box counts (a panel whose figures reach its right edge), not only its controls —
          // from a real overlap (a few px of its corner under the button's edge don't hide the button)
          if (el.dataset.floatingAvoid === 'box') {
            const r = el.getBoundingClientRect()
            const w = Math.min(r.right, right) - Math.max(r.left, left)
            const h = Math.min(r.bottom, bottom) - Math.max(r.top, top)
            if (w > 4 && h > 8 && w * h > 150) {
              end = true
              break
            }
            continue
          }
          const controls = el.querySelectorAll<HTMLElement>(
            'a, button, input, label, select, textarea, [role=radio], [role=checkbox]',
          )
          if (!controls.length || [...controls].some(shows)) {
            end = true
            break
          }
        }
      }
      setLift(up)
      setAtEnd(end)
      setCookieOpen(!!document.querySelector('[data-section=cookie-banner]'))
    }
    const later = () => {
      if (!frame) frame = requestAnimationFrame(measure)
    }
    measure()
    const tick = window.setInterval(later, 500)
    window.addEventListener('scroll', later, { passive: true })
    window.addEventListener('resize', later)
    // The page settling (photos, ratings arriving) moves what is under the buttons: measure again at once
    const settle = new ResizeObserver(later)
    settle.observe(document.body)
    return () => {
      settle.disconnect()
      window.clearInterval(tick)
      window.removeEventListener('scroll', later)
      window.removeEventListener('resize', later)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [box, side, key])
  return { lift, cookieOpen, atEnd }
}
