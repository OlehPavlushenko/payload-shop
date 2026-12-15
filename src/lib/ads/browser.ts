// Ad pixels in the browser (app «ads»): components/AdPixels loads Google's tag (GA4 + Google Ads, through the shop's
// server GTM when set) and Meta's pixel only after the cookie choice allows them, then sets `ready` here. The shop's
// events go through adEvent(): view → view_item / ViewContent, cart → add_to_cart / AddToCart, checkout →
// begin_checkout / InitiateCheckout; adPurchase() on the thank-you page sends Google Ads' purchase with Enhanced
// Conversions data (Google hashes it) and Meta's Purchase with event_id «purchase-<number>», the same id the
// server's Conversions API uses, so Meta counts it once. GA4's purchase comes only from the server (lib/ads/server).
// Nothing happens while the app is off or the visitor said no. Prices in kopecks. Plain TypeScript, browser only.
type Gtag = (...args: unknown[]) => void
type Fbq = (...args: unknown[]) => void
declare global {
  interface Window {
    gtag?: Gtag
    fbq?: Fbq
    dataLayer?: unknown[]
  }
}

export type AdIds = { ga4?: string; ads?: string; adsLabel?: string; pixel?: string; gtm?: string }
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
  } catch {
    // a blocked or broken tag never breaks the shop
  }
}

/** The thank-you page, once per order: Google Ads' conversion (with the buyer's e-mail / phone for Enhanced
 * Conversions) and Meta's Purchase, deduplicated with the server's. */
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
  try {
    if (window.gtag && ids.ads && ids.adsLabel) {
      const digits = (order.phone ?? '').replace(/\D/g, '')
      const phone =
        digits.length === 10 && digits.startsWith('0')
          ? `+38${digits}`
          : digits.length === 12
            ? `+${digits}`
            : undefined
      window.gtag('set', 'user_data', {
        ...(order.email && { email: order.email.trim().toLowerCase() }),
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
  } catch {
    // never breaks the page
  }
}

/** The loader has run (ids known); the thank-you page waits for it before adPurchase(). */
export const adReady = () => ids !== null
