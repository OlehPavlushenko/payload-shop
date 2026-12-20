'use client'
// Live preview of the theme editor (components/admin/ThemeEditor): when the storefront runs inside the editor's frame
// (same origin, opened with ?theme-preview=1 — remembered for the tab, so links inside the frame keep it), it takes the
// unsaved theme's CSS and layout attributes (lib/theme THEME_ATTRS on html) from the editor by postMessage and puts it in <style id="site-theme-preview">, switching the
// saved <style id="site-theme"> off meanwhile. Tells the editor «ready» after every page load, so the CSS follows
// navigation; hides the admin bar, the cookie banner and the promo popup there (the owner looks at the shop as a buyer). The page builder (ThemeEditor/PageBuilder)
// also sends «refresh» (the draft was saved: render the page again, keeping the scroll), «section» (one section's
// fields changed: render only it again — ./renderSection, ./sections), «pick» (sections — data-block=<id> —
// get a hover outline and a click on one tells the builder «picked»: links inside a section don't navigate then),
// «select» (mark the open section), «focus» (select it and scroll to it) and «slide» (the hero slider shows the open
// slide). The chat button and the team's remarks tab are hidden there too. Elsewhere it does nothing. Renders nothing.
import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { THEME_ATTRS } from '@/lib/themeAttrs'

import { renderSection } from './renderSection'
import { setFreshSection } from './sections'

const KEY = 'bh-theme-preview'
const PICKED = 'data-builder-picked'
// Hover and selected outlines of the sections while the page builder drives the frame
const PICK_CSS = `[data-block]{cursor:pointer}
[data-block]:hover{outline:2px dashed color-mix(in srgb,var(--primary) 55%,transparent);outline-offset:-2px}
[${PICKED}]{outline:3px solid var(--primary)!important;outline-offset:-3px}`

/** Scroll so the section's top sits below the sticky header (only when it is above that line, or `always`) */
function reveal(el: HTMLElement, always: boolean) {
  const head = document.querySelector('header')?.getBoundingClientRect()
  const offset = head && head.bottom > 0 ? head.bottom : 0
  const top = el.getBoundingClientRect().top
  if (!always && top >= offset) return
  window.scrollTo({ top: top + window.scrollY - offset - 16, behavior: 'smooth' })
}

/** Mark one section as the open one (none: id null) */
function select(id: string | null) {
  document.querySelectorAll(`[${PICKED}]`).forEach((el) => el.removeAttribute(PICKED))
  if (!id) return null
  const el = document.querySelector<HTMLElement>(`[data-block="${CSS.escape(id)}"]`)
  el?.setAttribute(PICKED, '')
  return el
}

export function ThemePreview() {
  const pathname = usePathname()
  const router = useRouter()
  useEffect(() => {
    if (window.parent === window) return
    try {
      if (new URLSearchParams(location.search).has('theme-preview'))
        sessionStorage.setItem(KEY, '1')
      if (!sessionStorage.getItem(KEY)) return
      // The promo popup doesn't open over the preview (the cookie banner is hidden by the preview CSS below)
      sessionStorage.setItem('bh-popup-shown', '1')
    } catch {
      return
    }
    const picking = () => !!document.getElementById('site-builder-pick')
    // The slide open in the builder per section: a section swapped in anew starts at slide 1, so it is sent again
    const slides = new Map<string, number | null>()
    const showSlide = (id: string, index: number | null) =>
      window.dispatchEvent(new CustomEvent('bh-builder-slide', { detail: { id, index } }))
    // A click on a section picks it; a link inside it would leave the page being edited — stopped
    const onClick = (e: MouseEvent) => {
      if (!picking()) return
      const target = e.target as Element | null
      const section = target?.closest<HTMLElement>('[data-block]')
      const id = section?.getAttribute('data-block')
      if (!section || !id) return
      if (target?.closest('a')) {
        e.preventDefault()
        e.stopPropagation()
      }
      reveal(section, false)
      select(id)
      window.parent.postMessage({ type: 'theme-preview-picked', id }, location.origin)
    }
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== window.parent) return
      const data = e.data as {
        type?: string
        css?: string
        id?: string | null
        index?: number | null
        page?: number
        attrs?: Record<string, string | undefined>
      }
      if (data?.type === 'theme-preview-refresh') {
        router.refresh()
        return
      }
      if (data?.type === 'theme-preview-section' && typeof data.id === 'string') {
        // One section's field changed: only that section is rendered again (./renderSection, ./sections); anything
        // it can't do alone (a pair, no access, an error) falls back to the whole page
        const id = data.id
        renderSection(Number(data.page), id)
          .then((got) => {
            if (!got) return router.refresh()
            // Looked at on the answer: the owner may have opened another section meanwhile
            const picked = !!document.querySelector(`[data-block="${CSS.escape(id)}"][${PICKED}]`)
            setFreshSection(id, got)
            // The new copy is a new element: the open section's outline and the open slide go back on it (two
            // frames: the copy is mounted and its slider listens by then)
            requestAnimationFrame(() =>
              requestAnimationFrame(() => {
                // (unless the owner has opened another section in these two frames)
                if (picked && !document.querySelector(`[${PICKED}]`)) select(id)
                const slide = slides.get(id)
                if (slide != null) showSlide(id, slide)
              }),
            )
          })
          .catch(() => router.refresh())
        return
      }
      if (data?.type === 'theme-preview-pick') {
        if (picking()) return
        const style = document.createElement('style')
        style.id = 'site-builder-pick'
        style.textContent = PICK_CSS
        document.head.appendChild(style)
        return
      }
      if (data?.type === 'theme-preview-slide' && typeof data.id === 'string') {
        // The hero slider of that section shows the open slide (blocks/HeroSlider/useBuilderSlide)
        const index = typeof data.index === 'number' ? data.index : null
        slides.set(data.id, index)
        showSlide(data.id, index)
        return
      }
      if (data?.type === 'theme-preview-select') {
        select(typeof data.id === 'string' ? data.id : null)
        return
      }
      if (data?.type === 'theme-preview-focus' && typeof data.id === 'string') {
        const el = select(data.id)
        if (el) reveal(el, true)
        return
      }
      if (data?.type !== 'theme-preview' || typeof data.css !== 'string') return
      let style = document.getElementById('site-theme-preview') as HTMLStyleElement | null
      if (!style) {
        style = document.createElement('style')
        style.id = 'site-theme-preview'
        document.head.appendChild(style)
      }
      style.textContent = `${data.css}
[data-admin-bar],[data-section="cookie-banner"],[data-floating-contact],[data-remarks-ui]{display:none!important}`
      document.getElementById('site-theme')?.setAttribute('media', 'not all')
      // Layout variants (lib/theme themeAttrs): set the chosen ones, drop the others
      for (const name of THEME_ATTRS) {
        const v = data.attrs?.[name]
        if (v) document.documentElement.setAttribute(name, v)
        else document.documentElement.removeAttribute(name)
      }
    }
    window.addEventListener('message', onMessage)
    // Capture: before the section's own handlers (Next links navigate in theirs)
    window.addEventListener('click', onClick, true)
    window.parent.postMessage(
      { type: 'theme-preview-ready', path: location.pathname },
      location.origin,
    )
    return () => {
      window.removeEventListener('message', onMessage)
      window.removeEventListener('click', onClick, true)
    }
  }, [pathname, router])
  return null
}
