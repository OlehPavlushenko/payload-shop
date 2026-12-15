// Marks the footer link of the page being viewed: aria-current="page" on every footer link whose address is this
// page (styled in globals.css «.site-footer a[aria-current=page]»), updated on each page change. The footer itself
// stays a cached server component; this only sets an attribute after it is on screen. Uses next/navigation.
'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

export function FooterActive() {
  const pathname = usePathname()
  const ref = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const footer = ref.current?.closest('footer')
    if (!footer) return
    const here = pathname.replace(/\/$/, '') || '/'
    for (const a of footer.querySelectorAll<HTMLAnchorElement>('a[href]')) {
      let url: URL
      try {
        url = new URL(a.href, location.href)
      } catch {
        continue
      }
      const same =
        url.origin === location.origin && (url.pathname.replace(/\/$/, '') || '/') === here
      // The logo («на головну») is not a menu item
      if (same && !a.classList.contains('footer-logo')) a.setAttribute('aria-current', 'page')
      else a.removeAttribute('aria-current')
    }
  }, [pathname])
  return <span aria-hidden hidden ref={ref} />
}
