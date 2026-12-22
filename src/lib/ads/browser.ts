// Ad pixels in the browser (app «ads»): components/AdPixels loads Google's tag (GA4 + Google Ads, through the shop's
// server GTM when set), Meta's and TikTok's pixels only after the cookie choice allows them, then sets the ids here. The
// shop's events go through adEvent(): view → view_item / ViewContent, cart → add_to_cart / AddToCart, checkout →
// begin_checkout / InitiateCheckout (TikTok's names are Meta's); adPurchase() on the thank-you page sends Google Ads'
// purchase with Enhanced Conversions data (Google hashes it), Meta's and TikTok's Purchase with event_id
// «purchase-<number>», the same id the server uses, so each counts it once. GA4's purchase comes only from the server (lib/ads/server).
// Nothing happens while the app is off or the visitor said no. Prices in kopecks. Plain TypeScript, browser only.
import { digits, phone380 } from '@/lib/phone'

type Gtag = (...args: unknown[]) => void
type Fbq = (...args: unknown[]) => void
/** TikTok's queue / library: only what the shop calls. */
export type Ttq = {
  page: () => void
  track: (event: string, data: object, options: { event_id: string }) => void
  identify: (user: { email?: string; phone_number?: string }) => void
  grantConsent: () => void
  revokeConsent: () => void
}
declare global {
  interface Window {
    gtag?: Gtag
    fbq?: Fbq
    ttq?: Ttq
    dataLayer?: unknown[]
  }
}

export type AdIds = {
  ga4?: string
  ads?: string
  adsLabel?: string
  pixel?: string
  tiktok?: string
  gtm?: string
}
type Granted = { analytics: boolean; marketing: boolean }

let ids: AdIds | null = null
let granted: Granted = { analytics: false, marketing: false }

export function setAdState(next: AdIds | null, choice: Granted) {
  ids = next
  granted = choice
}

export type AdItem = {
  id: number
  variant?: number | null
  title: string
  price: number
  quantity?: number
  options?: string
}
const itemId = (i: AdItem) => (i.variant ? `${i.id}-${i.variant}` : String(i.id))
const uah = (kop: number) => Math.round(kop) / 100
const value = (items: AdItem[]) => uah(items.reduce((s, i) => s + i.price * (i.quantity ?? 1), 0))
const gaItems = (items: AdItem[]) =>
  items.map((i) => ({
    item_id: itemId(i),
    item_name: i.title,
    ...(i.options && { item_variant: i.options }),
    price: uah(i.price),
    quantity: i.quantity ?? 1,
  }))
const metaData = (items: AdItem[]) => ({
  currency: 'UAH',
  value: value(items),
  content_type: 'product',
  content_ids: items.map(itemId),
  contents: items.map((i) => ({
    id: itemId(i),
    quantity: i.quantity ?? 1,
    item_price: uah(i.price),
  })),
})
const tiktokData = (items: AdItem[]) => ({
  currency: 'UAH',
  value: value(items),
  content_type: 'product',
  contents: items.map((i) => ({
    content_id: itemId(i),
    content_name: i.title,
    quantity: i.quantity ?? 1,
    price: uah(i.price),
  })),
})
/** +380XXXXXXXXX for a Ukrainian number, a full foreign one as typed (the ad tags hash it themselves). */
const intlPhone = (phone?: string | null) => {
  const n = phone380(phone) ?? (digits(phone).length === 12 ? digits(phone) : null)
  return n ? `+${n}` : undefined
}
const eventId = (kind: string) =>
  `${kind}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

const GA: Record<'view' | 'cart' | 'checkout', string> = {
  view: 'view_item',
  cart: 'add_to_cart',
  checkout: 'begin_checkout',
}
const META: Record<'view' | 'cart' | 'checkout', string> = {
  view: 'ViewContent',
  cart: 'AddToCart',
  checkout: 'InitiateCheckout',
}

/** A shop event for the ad accounts (no-op until the pixels are loaded and allowed). */
export function adEvent(kind: 'view' | 'cart' | 'checkout', items: AdItem[]) {
  if (!ids || !items.length || typeof window === 'undefined') return
  try {
    if (window.gtag && (granted.analytics || granted.marketing)) {
      window.gtag('event', GA[kind], {
        currency: 'UAH',
        value: value(items),
        items: gaItems(items),
      })
    }
    if (window.fbq && granted.marketing && ids.pixel)
      window.fbq('track', META[kind], metaData(items), { eventID: eventId(kind) })
    if (window.ttq && granted.marketing && ids.tiktok)
      window.ttq.track(META[kind], tiktokData(items), { event_id: eventId(kind) })
  } catch {
    // a blocked or broken tag never breaks the shop
  }
}

/** The thank-you page, once per order: Google Ads' conversion (with the buyer's e-mail / phone for Enhanced
 * Conversions), Meta's and TikTok's Purchase, deduplicated with the server's. */
export function adPurchase(order: {
  number: number | string
  total: number
  items: AdItem[]
  email?: string | null
  phone?: string | null
}) {
  if (!ids || typeof window === 'undefined' || !granted.marketing) return
  const key = `bh-ad-purchase-${order.number}`
  try {
    if (localStorage.getItem(key)) return
    localStorage.setItem(key, '1')
  } catch {
    // storage blocked: send anyway (the ad accounts dedupe by the order number)
  }
  const phone = intlPhone(order.phone)
  const email = order.email?.trim().toLowerCase()
  try {
    if (window.gtag && ids.ads && ids.adsLabel) {
      window.gtag('set', 'user_data', {
        ...(email && { email }),
        ...(phone && { phone_number: phone }),
        address: { country: 'UA' },
      })
      window.gtag('event', 'conversion', {
        send_to: `${ids.ads}/${ids.adsLabel}`,
        value: uah(order.total),
        currency: 'UAH',
        transaction_id: String(order.number),
      })
    }
    if (window.fbq && ids.pixel) {
      window.fbq(
        'track',
        'Purchase',
        { ...metaData(order.items), value: uah(order.total), order_id: String(order.number) },
        { eventID: `purchase-${order.number}` },
      )
    }
    if (window.ttq && ids.tiktok) {
      window.ttq.identify({ ...(email && { email }), ...(phone && { phone_number: phone }) })
      window.ttq.track(
        'Purchase',
        { ...tiktokData(order.items), value: uah(order.total), order_id: String(order.number) },
        { event_id: `purchase-${order.number}` },
      )
    }
  } catch {
    // never breaks the page
  }
}

/** The loader has run (ids known); the thank-you page waits for it before adPurchase(). */
export const adReady = () => ids !== null
