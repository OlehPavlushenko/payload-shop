'use client'
// Loads the ad tags after the visitor's cookie choice (components/CookieBanner: «analytics» → GA4, «marketing» →
// Google Ads and Meta) and again when it changes; nothing loads before a choice. Google's tag uses Consent Mode v2
// (denied by default, then the choice) and, when the shop has a server GTM, loads from it and sends through it.
// Meta's PageView follows client-side navigation. Hands the ids and the choice to lib/ads/browser. Renders nothing.
// Nothing loads in the admin's page builder frame (utilities/builderFrame).
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'

import { readCookieConsent } from '@/components/CookieBanner'
import { setAdState, type AdIds } from '@/lib/ads/browser'
import { inBuilderFrame } from '@/utilities/builderFrame'

function addScript(src: string) {
  if (document.querySelector(`script[src="${src}"]`)) return
  const s = document.createElement('script')
  s.async = true
  s.src = src
  document.head.appendChild(s)
}

function loadGoogle(ids: AdIds, analytics: boolean, marketing: boolean) {
  const id = ids.ga4 ?? ids.ads
  if (!id) return
  if (!window.gtag) {
    window.dataLayer = window.dataLayer ?? []
    window.gtag = function gtag() {
      // gtag.js reads the `arguments` object itself
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments)
    }
    window.gtag('consent', 'default', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    })
    addScript(
      `${ids.gtm ?? 'https://www.googletagmanager.com'}/gtag/js?id=${encodeURIComponent(id)}`,
    )
    window.gtag('js', new Date())
  }
  const m = marketing ? 'granted' : 'denied'
  window.gtag('consent', 'update', {
    analytics_storage: analytics ? 'granted' : 'denied',
    ad_storage: m,
    ad_user_data: m,
    ad_personalization: m,
  })
  if (ids.ga4 && analytics)
    window.gtag('config', ids.ga4, { ...(ids.gtm && { server_container_url: ids.gtm }) })
  if (ids.ads && marketing) window.gtag('config', ids.ads, { allow_enhanced_conversions: true })
}

function loadMeta(pixel: string) {
  if (window.fbq) return window.fbq('consent', 'grant')
  // Meta's own snippet: calls wait in a queue until fbevents.js loads and sets callMethod
  type Stub = ((...args: unknown[]) => void) & {
    callMethod?: (...a: unknown[]) => void
    queue: unknown[]
    push: unknown
    loaded: boolean
    version: string
  }
  const n = function fbq(...args: unknown[]) {
    if (n.callMethod) n.callMethod(...args)
    else n.queue.push(args)
  } as Stub
  n.queue = []
  n.push = n
  n.loaded = true
  n.version = '2.0'
  window.fbq = n
  ;(window as unknown as { _fbq?: unknown })._fbq = n
  addScript('https://connect.facebook.net/en_US/fbevents.js')
  n('init', pixel)
}

export function AdPixelsClient({ ids }: { ids: AdIds }) {
  const pathname = usePathname()
  const [metaOn, setMetaOn] = useState(false)

  useEffect(() => {
    if (inBuilderFrame()) return
    const apply = () => {
      const c = readCookieConsent()
      const analytics = !!c?.analytics
      const marketing = !!c?.marketing
      setAdState(ids, { analytics, marketing })
      if (!c) return
      if (analytics || marketing) loadGoogle(ids, analytics, marketing)
      if (marketing && ids.pixel) {
        loadMeta(ids.pixel)
        setMetaOn(true)
      } else if (window.fbq) {
        window.fbq('consent', 'revoke')
        setMetaOn(false)
      }
    }
    apply()
    window.addEventListener('cookie-consent', apply)
    return () => window.removeEventListener('cookie-consent', apply)
  }, [ids])

  // Meta's PageView on the first load and on every client-side page change (GA4 counts history changes itself)
  useEffect(() => {
    if (metaOn && window.fbq) window.fbq('track', 'PageView')
  }, [metaOn, pathname])

  return null
}
