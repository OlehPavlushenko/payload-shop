'use client'
// Loads the ad tags after the visitor's cookie choice (components/CookieBanner: «analytics» → GA4, «marketing» →
// Google Ads, Meta and TikTok) and again when it changes; nothing loads before a choice. Google's tag uses Consent
// Mode v2 (denied by default, then the choice) and, when the shop has a server GTM, loads from it and sends through it.
// Meta's PageView and TikTok's page() follow client-side navigation. Hands the ids and the choice to lib/ads/browser.
// Pages whose address carries a private key get no tags; the thank-you page's key is hidden first (lib/ads/privateUrl).
// Renders nothing.
// Nothing loads in the admin's page builder frame (utilities/builderFrame).
import { usePathname } from 'next/navigation'
import { useEffect, useRef } from 'react'

import { readCookieConsent } from '@/components/CookieBanner'
import { adReady, setAdState, type AdIds, type Ttq } from '@/lib/ads/browser'
import { hideOrderKey, isPrivateUrl } from '@/lib/ads/privateUrl'
import { inBuilderFrame } from '@/utilities/builderFrame'

function addScript(src: string) {
  if (document.querySelector(`script[src="${src}"]`)) return
  const s = document.createElement('script')
  s.async = true
  s.src = src
  document.head.appendChild(s)
}

type Choice = { analytics: boolean; marketing: boolean }

function loadGoogle(ids: AdIds, { analytics, marketing }: Choice, was: Choice) {
  const id = ids.ga4 ?? ids.ads
  if (!id) return
  if (!window.gtag) {
    if (!analytics && !marketing) return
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
  // «config» counts a page view: once per account
  if (ids.ga4 && analytics && !was.analytics)
    window.gtag('config', ids.ga4, { ...(ids.gtm && { server_container_url: ids.gtm }) })
  if (ids.ads && marketing && !was.marketing)
    window.gtag('config', ids.ads, { allow_enhanced_conversions: true })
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
    disablePushState: boolean
    allowDuplicatePageViews: boolean
  }
  const n = function fbq(...args: unknown[]) {
    if (n.callMethod) n.callMethod(...args)
    else n.queue.push(args)
  } as Stub
  n.queue = []
  n.push = n
  n.loaded = true
  n.version = '2.0'
  // AdPixelsClient reports page changes: Meta's own watch of the history would also report private addresses, and
  // without it Meta drops every PageView after the first unless told that repeats are meant
  n.disablePushState = true
  n.allowDuplicatePageViews = true
  window.fbq = n
  ;(window as unknown as { _fbq?: unknown })._fbq = n
  addScript('https://connect.facebook.net/en_US/fbevents.js')
  n('init', pixel)
}

function loadTiktok(pixel: string) {
  if (window.ttq) return window.ttq.grantConsent()
  // TikTok's own snippet: an array that keeps the calls until events.js loads and replays them
  type Queue = unknown[] & Record<string, unknown>
  const q = [] as unknown as Queue
  const w = window as unknown as Record<string, unknown>
  w.TiktokAnalyticsObject = 'ttq'
  const names =
    'page track identify instances debug on off once ready alias group enableCookie disableCookie holdConsent revokeConsent grantConsent'
  q.methods = names.split(' ')
  q.setAndDefer = (to: Queue, name: string) => {
    to[name] = (...args: unknown[]) => void to.push([name, ...args])
  }
  for (const name of names.split(' ')) (q.setAndDefer as (t: Queue, n: string) => void)(q, name)
  const src = 'https://analytics.tiktok.com/i18n/pixel/events.js'
  // The library may ask the snippet for one pixel's own queue
  q.instance = (id: string) => {
    const own = (q._i as Record<string, Queue>)[id] ?? ([] as unknown as Queue)
    for (const name of names.split(' ')) (q.setAndDefer as (t: Queue, n: string) => void)(own, name)
    return own
  }
  q._i = { [pixel]: Object.assign([], { _u: src }) }
  q._t = { [pixel]: Date.now() }
  q._o = { [pixel]: {} }
  window.ttq = q as unknown as Ttq
  addScript(`${src}?sdkid=${encodeURIComponent(pixel)}&lib=ttq`)
}

type Seen = { path: string; analytics: boolean; marketing: boolean }

export function AdPixelsClient({ ids }: { ids: AdIds }) {
  const pathname = usePathname()
  // What was already done: a refresh of the same page or the same choice again loads and reports nothing twice
  const seen = useRef<Seen>({ path: '', analytics: false, marketing: false })

  useEffect(() => {
    if (inBuilderFrame()) return
    const apply = () => {
      const c = readCookieConsent()
      const analytics = !!c?.analytics
      const marketing = !!c?.marketing
      if (analytics || marketing) {
        const clean = hideOrderKey(location.pathname + location.search)
        if (clean !== location.pathname + location.search)
          window.history.replaceState(null, '', clean)
      }
      if (isPrivateUrl(location.href)) return setAdState(null, { analytics, marketing })
      setAdState(ids, { analytics, marketing })
      const was = seen.current
      seen.current = { path: pathname, analytics, marketing }
      const newPage = was.path !== pathname

      if (was.analytics !== analytics || was.marketing !== marketing)
        loadGoogle(ids, { analytics, marketing }, was)
      if (marketing && ids.pixel) {
        if (!was.marketing) loadMeta(ids.pixel)
        if (newPage || !was.marketing) window.fbq?.('track', 'PageView')
      } else if (was.marketing) window.fbq?.('consent', 'revoke')
      if (marketing && ids.tiktok) {
        if (!was.marketing) loadTiktok(ids.tiktok)
        if (newPage || !was.marketing) window.ttq?.page()
      } else if (was.marketing) window.ttq?.revokeConsent()
    }
    // After Next's router has taken over history (its effects run after this one): else it puts the old address back
    const timer = window.setTimeout(apply)
    window.addEventListener('cookie-consent', apply)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('cookie-consent', apply)
    }
  }, [ids, pathname])

  // Loaded tags watch the address and the clicks themselves: a link to a private page opens as a full load, where no
  // tag is, and the click is not passed on to them (this listener stands before theirs)
  useEffect(() => {
    const open = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !adReady()) return
      const a = (e.target as Element | null)?.closest?.('a')
      if (!a || a.target === '_blank' || a.origin !== location.origin || !isPrivateUrl(a.href))
        return
      if (!seen.current.analytics && !seen.current.marketing) return
      e.preventDefault()
      e.stopImmediatePropagation()
      location.assign(a.href)
    }
    window.addEventListener('click', open, true)
    return () => window.removeEventListener('click', open, true)
  }, [])

  return null
}
