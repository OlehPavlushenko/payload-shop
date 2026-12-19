// «Назва для реклами»: Google Merchant's title rule — brand + what the product is + its key property + volume, up to 150
// characters, no promo words. The feeds use it when the field is empty (lib/feeds.server), the product form's
// «Згенерувати» puts it into the field (components/admin/ShoppingTitle). Plain TypeScript, server and browser.

/**
 * Google Merchant's title rule: brand + what the product is + its key property + volume, up to 150 characters, no
 * promo words («CHOICE Anti-Age Code, комплекс антиоксидантів, 60 капсул»). The subtitle's first clause says what it is.
 */
export function shoppingTitle(p: {
  title: string
  brand?: string | null
  subtitle?: string | null
  volume?: string | null
}): string {
  const parts: string[] = []
  const name =
    p.brand && !p.title.toLowerCase().includes(p.brand.toLowerCase())
      ? `${p.brand} ${p.title}`
      : p.title
  parts.push(name)
  const what = (p.subtitle ?? '').split(/[.,;:(]|\s[—–-]\s/)[0]?.trim()
  if (what && what.length <= 70 && !name.toLowerCase().includes(what.toLowerCase())) {
    parts.push(
      /^\p{Lu}[\p{Lu}\d-]/u.test(what) ? what : what.charAt(0).toLowerCase() + what.slice(1),
    )
  }
  const volume = p.volume?.trim()
  if (volume && !name.includes(volume)) parts.push(volume)
  let out = parts.join(', ')
  while (out.length > 150 && parts.length > 1)
    out = (parts.splice(parts.length - 2, 1), parts.join(', '))
  return out.slice(0, 150)
}
