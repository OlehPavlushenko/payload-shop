// «Збери свій набір» (bundle builders, globals/Bundles): the discount for a set the buyer put together. A builder
// lists the products allowed in it and tiers by how many units are in the set (e.g. 3 → −10%, 4 → −15%, 5 → −20%);
// by default each product once, or up to `repeat` units of one product, and with `variants` products with variants
// too (a unit = product + the chosen variant). The buyer's set is a claim kept in the browser ({ slug, products,
// variants? }, claimItems); the discount is counted from the cart's real lines: each unit takes one unit of a fitting
// cart line, the cheapest (a unit counts in one set only), products not allowed or not in the cart drop out, and a set below the first tier gets
// nothing (such a set is reported as partial, for «ще N — і −X%»). A tier of 0% makes a set without a discount: kept
// together in the cart and the order (packaging, card), its units open to every other discount. Units in a set leave «Більше — вигідніше» (lib/quantityBreaks), so nothing is discounted twice.
// A set can be a gift (claim.gift): the packaging is an ordinary product line in the cart (its own price and stock), the
// card text goes with the order to the manager (lib/checkout/orderLines giftNoteOf).
// The same pure functions price the cart drawer, the checkout and the order on the server. Amounts in kopecks.

export type BundleTier = { count: number; percent: number }
/** repeat: how many units of one product (one variant) a set may hold (1 = only different ones); variants: products
 *  with variants are allowed (the buyer picks one; different variants are different items). */
export type BundleDef = {
  slug: string
  title: string
  tiers: BundleTier[]
  productIds: number[]
  max: number
  repeat?: number
  variants?: boolean
  /** Its tiers count the whole cart (lib/discounts/positions). */
  countCart?: boolean
  /** Its sets count with loose goods (lib/discounts/positions markCounted; only for the browser). */
  counted?: boolean
  /** A product the cart must hold for the set to count («Купують разом»: the product whose page offers it). */
  must?: number
  /** «Подарунок за повний набір»: given at 1 ₴ with each set at the last tier (the engine adds the line). */
  gift?: {
    product: number
    price: number
    title: string
    image: string | null
    available: boolean
    left?: number
  }
}
/** A set the buyer made a gift of: the chosen packaging (a product of the shop, sold as a cart line) and the card text. */
export type BundleGift = { wrap?: number | null; card?: string }
/** products[i] with variants[i] (null / missing = no variant) is one unit of the set; a product may repeat. */
export type BundleClaim = {
  slug: string
  products: number[]
  variants?: (number | null)[]
  gift?: BundleGift
}
export type BundleItem = { product: number; variant: number | null }
export type BundleLine = {
  product: number
  variant?: number | null
  price: number
  quantity: number
}
export type BundleGroup = {
  slug: string
  title: string
  count: number
  percent: number
  discount: number
  /** The claim's index in the stored list (to edit or drop it from the cart). */
  claim: number
  /** The units in the set with the unit price each one was counted at (line: its place in the cart's lines). */
  products: { product: number; variant: number | null; price: number; line?: number }[]
  gift?: BundleGift
}
/** A set the buyer started but that is below the first tier now (a product left the cart): «ще N — і −X%». */
export type PartialSet = {
  slug: string
  title: string
  claim: number
  count: number
  need: number
  percent: number
  gift?: boolean
  counted?: boolean
}

export const cleanTiers = (
  tiers?: { count?: number | null; percent?: number | null }[] | null,
): BundleTier[] =>
  (tiers ?? [])
    .map((t) => ({
      count: Math.floor(Number(t.count)),
      percent: Math.min(80, Math.max(0, Number(t.percent))),
    }))
    .filter((t) => t.count >= 2 && t.percent >= 0)
    .sort((a, b) => a.count - b.count)

/** Does the builder give a discount at all (false: a set only for convenience)? */
export const givesDiscount = (tiers: BundleTier[]) => tiers.some((t) => t.percent > 0)

/** A set's discount in kopecks, rounded to whole hryvnias (the shop's prices are whole, so the total stays whole). */
export const bundleDiscount = (sum: number, percent: number) =>
  Math.round((sum * percent) / 10000) * 100

/** The percent for a set of `count` products. */
export const bundlePercent = (tiers: BundleTier[], count: number) =>
  tiers.reduce((p, t) => (count >= t.count ? t.percent : p), 0)

/** The next tier after `count`, for «ще N — і −X%». */
export const nextTier = (tiers: BundleTier[], count: number) =>
  tiers.find((t) => t.count > count) ?? null

export const itemKey = (i: BundleItem) => `${i.product}:${i.variant ?? 0}`

/** A claim's units as its builder allows them: allowed products only, each product / variant at most `repeat` times
 *  (1: different ones only), at most `max` units. Shared by the cart (applyBundles) and the discounts engine. */
export function claimItems(
  c: BundleClaim,
  def: Pick<BundleDef, 'productIds' | 'max' | 'repeat'>,
): BundleItem[] {
  const repeat = Math.max(1, Math.min(5, def.repeat ?? 1))
  const seen = new Map<string, number>()
  const out: BundleItem[] = []
  c.products.forEach((product, i) => {
    if (out.length >= def.max || !def.productIds.includes(product)) return
    const item = { product, variant: c.variants?.[i] ?? null }
    const n = seen.get(itemKey(item)) ?? 0
    if (n >= repeat) return
    seen.set(itemKey(item), n + 1)
    out.push(item)
  })
  return out
}

/** Does a cart line give a unit for this item (the same product; the same variant when the item has one)? */
export const lineFits = (l: { product: number; variant?: number | null }, i: BundleItem) =>
  l.product === i.product && (i.variant === null || (l.variant ?? null) === i.variant)

const plain = (def?: BundleDef) => !!def && !givesDiscount(def.tiers)

/** Sets in the cart: their discount and how many units of each product they used. */
export function applyBundles(defs: BundleDef[], claims: BundleClaim[], lines: BundleLine[]) {
  // Units left on each line; an item takes the cheapest fitting line
  const left = lines.map((l) => l.quantity)
  const used = new Map<number, number>()
  const groups: BundleGroup[] = []
  const partial: PartialSet[] = []
  // Sets with a discount take their units first (as the engine counts them); a claim keeps its place in the list
  const queue = claims
    .slice(0, 10)
    .map((c, k) => ({ c, k, def: defs.find((d) => d.slug === c.slug) }))
    .sort((a, b) => Number(plain(a.def)) - Number(plain(b.def)))
  for (const { c, k, def } of queue) {
    if (!def) continue
    const picked: number[] = []
    const take = left.slice()
    for (const item of claimItems(c, def)) {
      const i = lines
        .map((_, k) => k)
        .filter((k) => take[k] > 0 && lineFits(lines[k], item))
        .sort((a, b) => lines[a].price - lines[b].price)[0]
      if (i === undefined) continue
      take[i]--
      picked.push(i)
    }
    // «Купують разом» without its main product is no set (a hand-made claim of two offered products)
    const holds = !def.must || lines.some((l) => l.product === def.must && l.quantity > 0)
    const percent = holds ? bundlePercent(def.tiers, picked.length) : 0
    if (!holds || picked.length < (def.tiers[0]?.count ?? Infinity)) {
      const next = nextTier(def.tiers, picked.length)
      if (picked.length && next)
        partial.push({
          slug: def.slug,
          title: def.title,
          claim: k,
          count: picked.length,
          need: next.count - picked.length,
          percent: next.percent,
          ...(c.gift ? { gift: true } : {}),
          ...(def.counted ? { counted: true } : {}),
        })
      continue
    }
    let sum = 0
    const products: BundleGroup['products'] = []
    for (const i of picked) {
      const l = lines[i]
      left[i]--
      // Units of a set without a discount stay open to «Більше — вигідніше»
      if (percent) used.set(l.product, (used.get(l.product) ?? 0) + 1)
      sum += l.price
      products.push({ product: l.product, variant: l.variant ?? null, price: l.price, line: i })
    }
    groups.push({
      slug: def.slug,
      title: def.title,
      count: picked.length,
      percent,
      discount: bundleDiscount(sum, percent),
      claim: k,
      products,
      ...(c.gift ? { gift: c.gift } : {}),
    })
  }
  return { discount: groups.reduce((s, g) => s + g.discount, 0), groups, partial, used }
}

/** «Збери свій детокс-набір: 4 шт. −15%» lines for the order and the receipt. */
export const bundleNote = (groups: BundleGroup[]) =>
  groups.map((g) => `${g.title}: ${g.count} шт.${g.percent ? ` −${g.percent}%` : ''}`).join('; ')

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
    .filter(
      (c): c is BundleClaim =>
        !!c &&
        typeof (c as BundleClaim).slug === 'string' &&
        Array.isArray((c as BundleClaim).products),
    )
    .slice(0, 10)
    .map((c) => {
      // Products and their variants stay paired (a bad product drops its variant too)
      const pairs = c.products
        .map((p, i) => [Number(p), c.variants?.[i] == null ? null : Number(c.variants[i])] as const)
        .filter(([p, v]) => Number.isInteger(p) && (v === null || (Number.isInteger(v) && v > 0)))
        .slice(0, 8)
      const out: BundleClaim = { slug: c.slug.slice(0, 40), products: pairs.map(([p]) => p) }
      if (pairs.some(([, v]) => v !== null)) out.variants = pairs.map(([, v]) => v)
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
export const removeClaim = (index: number) =>
  writeClaims(readClaims().filter((_, i) => i !== index))
/** Take one unit of a product (that variant, if given) out of a set: its unit left the cart. */
export function removeFromClaim(index: number, product: number, variant: number | null = null) {
  writeClaims(
    readClaims().map((c, i) => {
      if (i !== index) return c
      // That variant's unit first, else a unit of the product without a variant
      const exact = c.products.findIndex(
        (p, k) => p === product && (c.variants?.[k] ?? null) === variant,
      )
      const at =
        exact >= 0
          ? exact
          : c.products.findIndex(
              (p, k) => p === product && (variant === null || (c.variants?.[k] ?? null) === null),
            )
      if (at < 0) return c
      const products = c.products.filter((_, k) => k !== at)
      const variants = c.variants?.filter((_, k) => k !== at)
      return {
        ...c,
        products,
        ...(variants?.some((v) => v !== null) ? { variants } : { variants: undefined }),
      }
    }),
  )
}
/** Change a set's gift (the cart's «прибрати пакування» keeps the gift and its card). */
export const setClaimGift = (index: number, gift: BundleGift | undefined) =>
  writeClaims(
    readClaims().map((c, i) =>
      i === index ? { slug: c.slug, products: c.products, ...(gift ? { gift } : {}) } : c,
    ),
  )
export const clearClaims = () => writeClaims([])
