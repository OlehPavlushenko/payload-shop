// Discount codes: the pure calculation shared by the server (POST /api/discounts/validate, later the checkout)
// and the storefront (cart drawer), plus the browser storage of the code a shopper entered or won
// (promo popup, spin wheel). Amounts are kopecks. Plain TypeScript; storage helpers are no-ops on the server.

export type DiscountType = 'percentage' | 'fixed' | 'freeShipping'

export type DiscountRule = {
  code: string
  title?: string | null
  type: DiscountType
  /** percentage: 10 = −10 % */
  percent?: number | null
  /** fixed: kopecks off the order */
  amount?: number | null
  /** kopecks; the code works from this subtotal */
  minSubtotal?: number | null
}

export type DiscountResult =
  | {
      valid: true
      code: string
      title: string
      type: DiscountType
      /** kopecks taken off the goods (0 for free shipping) */
      discount: number
      freeShipping: boolean
      /** short Ukrainian label for the summary line, e.g. «−10 %» */
      label: string
    }
  | { valid: false; code: string; message: string }

export const normalizeCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, '')

/** What a code gives on a given subtotal, or why it doesn't apply. */
export function applyDiscount(rule: DiscountRule, subtotal: number): DiscountResult {
  const code = normalizeCode(rule.code)
  const min = rule.minSubtotal ?? 0
  if (subtotal < min) {
    return {
      valid: false,
      code,
      message: `Код діє від ${Math.round(min / 100).toLocaleString('uk-UA')} ₴ — додайте ще ${Math.ceil((min - subtotal) / 100).toLocaleString('uk-UA')} ₴.`,
    }
  }
  const title = rule.title || code
  if (rule.type === 'freeShipping') {
    return { valid: true, code, title, type: rule.type, discount: 0, freeShipping: true, label: 'Безкоштовна доставка' }
  }
  if (rule.type === 'percentage') {
    const percent = Math.min(100, Math.max(0, rule.percent ?? 0))
    const discount = Math.round((subtotal * percent) / 100)
    return { valid: true, code, title, type: rule.type, discount, freeShipping: false, label: `−${percent} %` }
  }
  const discount = Math.min(subtotal, Math.max(0, rule.amount ?? 0))
  return {
    valid: true,
    code,
    title,
    type: rule.type,
    discount,
    freeShipping: false,
    label: `−${Math.round(discount / 100).toLocaleString('uk-UA')} ₴`,
  }
}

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
  window.dispatchEvent(new CustomEvent(DISCOUNT_EVENT, { detail: code ? normalizeCode(code) : null }))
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
