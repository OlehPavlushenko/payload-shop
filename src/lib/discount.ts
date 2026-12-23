// Discount codes: how a code is written (normalizeCode) and the browser storage of the code a shopper entered or
// won (promo popup, spin wheel); the pricing itself is lib/discounts (engine + /next/cart/price). Plain TypeScript;
// storage helpers are no-ops on the server.

export const normalizeCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, '')

/** Is the typed code only the pattern of buyers' own one-off codes («Курс закінчується», «Подяка за фото»)? */
export const isPatternCode = (typed: string, patterns: (string | null | undefined)[]) =>
  patterns.some((p) => !!p && normalizeCode(p) === normalizeCode(typed))

// ── Browser storage of the chosen code ─────────────────────────────────────────────────────────────

const KEY = 'bh-discount-code'
export const DISCOUNT_EVENT = 'bh:discount-code'

// The code saved during this page view (undefined: none yet, read the storage), so a blocked storage still works
let pageCode: string | null | undefined

/** Remember a code for the cart (entered in the drawer, or won in the popup / spin wheel). */
export function saveDiscountCode(code: string | null) {
  if (typeof window === 'undefined') return
  pageCode = code ? normalizeCode(code) : null
  try {
    if (code) window.localStorage.setItem(KEY, normalizeCode(code))
    else window.localStorage.removeItem(KEY)
  } catch {
    // storage blocked: the code lives only for this page view
  }
  window.dispatchEvent(
    new CustomEvent(DISCOUNT_EVENT, { detail: code ? normalizeCode(code) : null }),
  )
}

export function readDiscountCode(): string | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage.getItem(KEY)
  } catch {
    return null
  }
}

/** The code the cart uses now: the one saved on this page, else the stored one (null on the server). */
export function currentDiscountCode(): string | null {
  return pageCode !== undefined ? pageCode : readDiscountCode()
}
