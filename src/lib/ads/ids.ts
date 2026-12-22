// The ad accounts' public ids as the shop accepts them (app «ads»): the storefront loads a pixel only with an id of the
// right shape (components/AdPixels), and the server and the settings panel (lib/ads/server) judge by the same rule, so
// the panel never says «connected» about an id the browser refuses. Pure, no imports.
const SHAPE = {
  ga4: /^G-[A-Z0-9]+$/,
  ads: /^AW-\d+$/,
  meta: /^\d{6,20}$/,
  tiktok: /^[A-Z0-9]{10,40}$/,
}

/** The trimmed id, or undefined when it is empty or not this account's kind of id. */
export function adId(account: keyof typeof SHAPE, value?: string | null): string | undefined {
  const id = (value ?? '').trim()
  return SHAPE[account].test(id) ? id : undefined
}
