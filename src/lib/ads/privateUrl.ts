// Private links and the ad pixels (app «ads»): a pixel sends the page's address to Google / Meta / TikTok, and some of
// ours carry a key that opens an order, a subscription or a password form. isPrivateUrl() = such an address: no pixel
// loads or reports there (components/AdPixels/Client). The thank-you page is where the purchase is counted, so its key
// moves out of the address into a cookie only that page gets (hideOrderKey); the page takes the key from either
// (app/(app)/checkout/thank-you). Plain TypeScript, tests in tests/int/ads.
const THANK_YOU = '/checkout/thank-you'
const KEY_PATHS = /^\/(subscription|review)\/[^/]+/
const KEY_PARAMS = ['t', 'token', 'accessToken', 'email', 'resume', 'reorder']
const DAYS = 30

export function isPrivateUrl(href: string): boolean {
  const u = new URL(href, 'http://shop.local')
  return KEY_PATHS.test(u.pathname) || KEY_PARAMS.some((k) => u.searchParams.has(k))
}

/** The cookie with an order's key: one per order, so two open thank-you pages both survive a refresh. */
export const orderKeyCookie = (order: string | number) => `bh-order-${order}`

/** Browser only. A thank-you address with its key → the key saved in the cookie and the address without it. Any other
 * address, or a browser that refuses cookies (the page would not open again) → the address as it was. */
export function hideOrderKey(path: string): string {
  const u = new URL(path, location.origin)
  const order = u.searchParams.get('order') ?? ''
  const key = u.searchParams.get('t') ?? ''
  if (u.pathname !== THANK_YOU || !/^\d+$/.test(order) || !/^[0-9a-f-]{36}$/.test(key)) return path
  // Its path is the thank-you page's, so only there can it be read back
  const secure = location.protocol === 'https:' ? '; Secure' : ''
  if (!navigator.cookieEnabled) return path
  document.cookie = `${orderKeyCookie(order)}=${key}; Path=${THANK_YOU}; Max-Age=${DAYS * 86400}; SameSite=Lax${secure}`
  u.searchParams.delete('t')
  return u.pathname + u.search
}
