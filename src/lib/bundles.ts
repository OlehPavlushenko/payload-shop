// «Збери свій набір» (bundle builders, globals/Bundles): the discount for a set the buyer put together. A builder
// lists the products allowed in it and tiers by how many different products are in the set (e.g. 3 → −10%,
// 4 → −15%, 5 → −20%). The buyer's set is a claim kept in the browser ({ slug, products }); the discount is
// counted from the cart's real lines: each product in a claim takes one unit of that product in the cart (a unit
// counts in one set only), products not allowed or not in the cart drop out, and a set below the first tier gets
// nothing (such a set is reported as partial, for «ще N — і −X%»). Units in a set leave «Більше — вигідніше» (lib/quantityBreaks), so nothing is discounted twice.
// A set can be a gift (claim.gift): the packaging is an ordinary product line in the cart (its own price and stock), the
// card text goes with the order to the manager (lib/checkout/placeOrder.server giftNote).
// The same pure functions price the cart drawer, the checkout and the order on the server. Amounts in kopecks.

export type BundleTier = { count: number; percent: number }
export type BundleDef = { slug: string; title: string; tiers: BundleTier[]; productIds: number[]; max: number }
/** A set the buyer made a gift of: the chosen packaging (a product of the shop, sold as a cart line) and the card text. */
export type BundleGift = { wrap?: number | null; card?: string }
export type BundleClaim = { slug: string; products: number[]; gift?: BundleGift }
export type BundleLine = { product: number; price: number; quantity: number }
export type BundleGroup = {
  slug: string
  title: string
  count: number
  percent: number
  discount: number
  /** The claim's index in the stored list (to edit or drop it from the cart). */
  claim: number
  /** The products in the set with the unit price each one was counted at. */
  products: { product: number; price: number }[]
  gift?: BundleGift
}
/** A set the buyer started but that is below the first tier now (a product left the cart): «ще N — і −X%». */
export type PartialSet = { slug: string; title: string; claim: number; count: number; need: number; percent: number }

export const cleanTiers = (tiers?: { count?: number | null; percent?: number | null }[] | null): BundleTier[] =>
  (tiers ?? [])
    .map((t) => ({ count: Math.floor(Number(t.count)), percent: Math.min(80, Math.max(0, Number(t.percent))) }))
    .filter((t) => t.count >= 2 && t.percent > 0)
    .sort((a, b) => a.count - b.count)

/** A set's discount in kopecks, rounded to whole hryvnias (the shop's prices are whole, so the total stays whole). */
export const bundleDiscount = (sum: number, percent: number) => Math.round((sum * percent) / 10000) * 100

/** The percent for a set of `count` products. */
export const bundlePercent = (tiers: BundleTier[], count: number) => tiers.reduce((p, t) => (count >= t.count ? t.percent : p), 0)

/** The next tier after `count`, for «ще N — і −X%». */
export const nextTier = (tiers: BundleTier[], count: number) => tiers.find((t) => t.count > count) ?? null

/** Sets in the cart: their discount and how many units of each product they used. */
export function applyBundles(defs: BundleDef[], claims: BundleClaim[], lines: BundleLine[]) {
  const left = new Map<number, { qty: number; price: number }>()
  for (const l of lines) {
    const x = left.get(l.product)
    // The cheapest line of a product prices its unit in a set (variants of one product)
    left.set(l.product, { qty: (x?.qty ?? 0) + l.quantity, price: x ? Math.min(x.price, l.price) : l.price })
  }
  const used = new Map<number, number>()
  const groups: BundleGroup[] = []
  const partial: PartialSet[] = []
  for (const [k, c] of claims.slice(0, 10).entries()) {
    const def = defs.find((d) => d.slug === c.slug)
    if (!def) continue
    const picked: number[] = []
    for (const id of [...new Set(c.products)].slice(0, def.max)) {
      const l = left.get(id)
      if (!def.productIds.includes(id) || !l || l.qty <= 0) continue
      picked.push(id)
    }
    const percent = bundlePercent(def.tiers, picked.length)
    if (!percent) {
      const next = nextTier(def.tiers, picked.length)
      if (picked.length && next) partial.push({ slug: def.slug, title: def.title, claim: k, count: picked.length, need: next.count - picked.length, percent: next.percent })
      continue
    }
    let sum = 0
    const products: BundleGroup['products'] = []
    for (const id of picked) {
      const l = left.get(id)!
      l.qty -= 1
      used.set(id, (used.get(id) ?? 0) + 1)
      sum += l.price
      products.push({ product: id, price: l.price })
    }
    groups.push({ slug: def.slug, title: def.title, count: picked.length, percent, discount: bundleDiscount(sum, percent), claim: k, products, ...(c.gift ? { gift: c.gift } : {}) })
  }
  return { discount: groups.reduce((s, g) => s + g.discount, 0), groups, partial, used }
}

/** «Збери свій детокс-набір: 4 шт. −15%» lines for the order and the receipt. */
export const bundleNote = (groups: BundleGroup[]) => groups.map((g) => `${g.title}: ${g.count} шт. −${g.percent}%`).join('; ')

// ── The buyer's sets in the browser ────────────────────────────────────────────────────────────────
export const CLAIMS_KEY = 'bh-bundles'
export const CLAIMS_EVENT = 'bundles:change'

export const CARD_MAX = 200

/** A postcard text as kept: no control characters (line breaks stay, at most 4), trimmed, up to CARD_MAX. */
export const cleanCard = (v: unknown) =>
  typeof v === 'string'
    ? v
        .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '')
        .replace(/\n{2,}/g, '\n')
        .split('\n')
        .slice(0, 5)
        .join('\n')
        .trim()
        .slice(0, CARD_MAX)
    : ''

/** Claims from the browser or a request body, cut to known fields and sizes (the server trusts nothing else). */
export function cleanClaims(v: unknown): BundleClaim[] {
  return (Array.isArray(v) ? v : [])
    .filter((c): c is BundleClaim => !!c && typeof (c as BundleClaim).slug === 'string' && Array.isArray((c as BundleClaim).products))
    .slice(0, 10)
    .map((c) => {
      const out: BundleClaim = { slug: c.slug.slice(0, 40), products: c.products.map(Number).filter(Number.isInteger).slice(0, 8) }
      const g = c.gift && typeof c.gift === 'object' ? c.gift : null
      if (g) {
        const wrap = Number(g.wrap)
        const card = cleanCard(g.card)
        if (Number.isInteger(wrap) && wrap > 0) out.gift = { wrap }
        if (card) out.gift = { ...out.gift, card }
        if (!out.gift) out.gift = {}
      }
      return out
    })
}

export function readClaims(): BundleClaim[] {
  try {
    return cleanClaims(JSON.parse(localStorage.getItem(CLAIMS_KEY) || '[]'))
  } catch {
    return []
  }
}

export function writeClaims(claims: BundleClaim[]) {
  try {
    localStorage.setItem(CLAIMS_KEY, JSON.stringify(claims.slice(-10)))
  } catch {}
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(CLAIMS_EVENT))
}

export const addClaim = (claim: BundleClaim) => writeClaims([...readClaims(), claim])
/** Replace a set (the builder's edit mode, /bundle/<slug>?edit=<index>). */
export const updateClaim = (index: number, claim: BundleClaim) =>
  writeClaims(readClaims().map((c, i) => (i === index ? claim : c)))
/** Drop a set (by its index in the stored list) — the cart drawer's «Прибрати набір». */
export const removeClaim = (index: number) => writeClaims(readClaims().filter((_, i) => i !== index))
/** Take one product out of a set (its unit left the cart). */
export const removeFromClaim = (index: number, product: number) =>
  writeClaims(readClaims().map((c, i) => (i === index ? { ...c, products: c.products.filter((p) => p !== product) } : c)))
/** Change a set's gift (the cart's «прибрати пакування» keeps the gift and its card). */
export const setClaimGift = (index: number, gift: BundleGift | undefined) =>
  writeClaims(readClaims().map((c, i) => (i === index ? { slug: c.slug, products: c.products, ...(gift ? { gift } : {}) } : c)))
export const clearClaims = () => writeClaims([])
