// Gift certificates, the part shared by the server and the page: the code format GIFT-XXXX-XXXX (letters and digits
// that can't be mixed up), its normal form for lookups, and the sums a buyer may choose (lib/giftCards.server issues
// and spends them). Plain TypeScript; node or browser crypto.

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function newGiftCode() {
  const bytes = new Uint8Array(8)
  globalThis.crypto.getRandomValues(bytes)
  const s = [...bytes].map((b) => ALPHABET[b % ALPHABET.length]).join('')
  return `GIFT-${s.slice(0, 4)}-${s.slice(4)}`
}

/** «gift abcd efgh» → «GIFT-ABCD-EFGH» (spaces, dashes and case don't matter). */
export function normalizeGiftCode(input: string) {
  const s = input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .replace(/^GIFT/, '')
  return s.length === 8 ? `GIFT-${s.slice(0, 4)}-${s.slice(4)}` : ''
}

export const GIFT_DEFAULTS = { amounts: [500, 1000, 2000], min: 200, max: 10000, months: 12 }

/** The sums offered (₴) from the setting «500, 1000, 2000». */
export function giftAmounts(text?: string | null) {
  const list = (text ?? '')
    .split(/[,;\s]+/)
    .map((x) => Math.round(Number(x)))
    .filter((n) => Number.isFinite(n) && n > 0)
  return list.length ? [...new Set(list)].sort((a, b) => a - b) : GIFT_DEFAULTS.amounts
}
