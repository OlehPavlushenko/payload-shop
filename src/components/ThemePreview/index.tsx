'use client'
// Live preview of the theme editor (components/admin/ThemeEditor): when the storefront runs inside the editor's frame
// (same origin, opened with ?theme-preview=1 — remembered for the tab, so links inside the frame keep it), it takes the
// unsaved theme's CSS and layout attributes (lib/theme THEME_ATTRS on html) from the editor by postMessage and puts it in <style id="site-theme-preview">, switching the
// saved <style id="site-theme"> off meanwhile. Tells the editor «ready» after every page load, so the CSS follows
// navigation; hides the admin bar there (the owner looks at the shop as a buyer). Elsewhere it does nothing. Renders nothing.
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import { THEME_ATTRS } from '@/lib/theme'

const KEY = 'bh-theme-preview'

export function ThemePreview() {
  const pathname = usePathname()
  useEffect(() => {
    if (window.parent === window) return
    try {
      if (new URLSearchParams(location.search).has('theme-preview'))
        sessionStorage.setItem(KEY, '1')
      if (!sessionStorage.getItem(KEY)) return
    } catch {
      return
    }
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.source !== window.parent) return
      const data = e.data as {
        type?: string
        css?: string
        attrs?: Record<string, string | undefined>
      }
      if (data?.type !== 'theme-preview' || typeof data.css !== 'string') return
      let style = document.getElementById('site-theme-preview') as HTMLStyleElement | null
      if (!style) {
        style = document.createElement('style')
        style.id = 'site-theme-preview'
        document.head.appendChild(style)
      }
      style.textContent = `${data.css}
[data-admin-bar]{display:none!important}`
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
  }, [pathname])
  return null
}
