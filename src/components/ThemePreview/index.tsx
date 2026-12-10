'use client'
// Live preview of the theme editor (components/admin/ThemeEditor): when the storefront runs inside the editor's frame
// (same origin, opened with ?theme-preview=1 — remembered for the tab, so links inside the frame keep it), it takes the
// unsaved theme's CSS and layout attributes (lib/theme THEME_ATTRS on html) from the editor by postMessage and puts it in <style id="site-theme-preview">, switching the
// saved <style id="site-theme"> off meanwhile. Tells the editor «ready» after every page load, so the CSS follows
// navigation; hides the admin bar, the cookie banner and the promo popup there (the owner looks at the shop as a buyer). The page builder (ThemeEditor/PageBuilder)
// also sends «refresh» (the draft was saved: render the page again, keeping the scroll) and «focus» (scroll to a section,
// data-block=<id>, and outline it for a moment). Elsewhere it does nothing. Renders nothing.
import { usePathname, useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { THEME_ATTRS } from '@/lib/themeAttrs'

const KEY = 'bh-theme-preview'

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
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== window.parent) return
      const data = e.data as {
        type?: string
        css?: string
        id?: string
        attrs?: Record<string, string | undefined>
      }
      if (data?.type === 'theme-preview-refresh') {
        router.refresh()
        return
      }
      if (data?.type === 'theme-preview-focus' && typeof data.id === 'string') {
        const el = document.querySelector<HTMLElement>(`[data-block="${CSS.escape(data.id)}"]`)
        if (!el) return
        // Below the sticky header, not under it
        const head = document.querySelector('header')?.getBoundingClientRect()
        const offset = head && head.bottom > 0 ? head.bottom : 0
        window.scrollTo({
          top: el.getBoundingClientRect().top + window.scrollY - offset - 16,
          behavior: 'smooth',
        })
        el.style.outline = '3px solid color-mix(in srgb, var(--primary) 70%, transparent)'
        el.style.outlineOffset = '-3px'
        window.setTimeout(() => {
          el.style.outline = ''
          el.style.outlineOffset = ''
        }, 1600)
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
[data-admin-bar],[data-section="cookie-banner"]{display:none!important}`
      document.getElementById('site-theme')?.setAttribute('media', 'not all')
      // Layout variants (lib/theme themeAttrs): set the chosen ones, drop the others
      for (const name of THEME_ATTRS) {
        const v = data.attrs?.[name]
        if (v) document.documentElement.setAttribute(name, v)
        else document.documentElement.removeAttribute(name)
      }
    }
    window.addEventListener('message', onMessage)
    window.parent.postMessage(
      { type: 'theme-preview-ready', path: location.pathname },
      location.origin,
    )
    return () => window.removeEventListener('message', onMessage)
  }, [pathname, router])
  return null
}
