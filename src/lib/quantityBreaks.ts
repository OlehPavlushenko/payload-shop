// «Більше — вигідніше» (quantity breaks): buy more of one product, pay less per item — e.g. 2 pcs −10%, 3 pcs −15%.
// The tiers come from the product (volume.mode «own»), else the shop's default (CheckoutSettings volumeDefault),
// or none (mode «off»). The tier is chosen by how many of the product are in the cart (its variants together).
// The same pure functions price the product page tiles, the cart drawer, the checkout summary and the order on the
// server, so everyone sees the same discount. Amounts in kopecks. Plain TypeScript.

export type Tier = { quantity: number; percent: number }
export type VolumeRules = {
  mode?: 'default' | 'own' | 'off' | null
  tiers?: Tier[] | null
  popular?: number | null
}
export type ShopVolume = {
  enabled?: boolean | null
  tiers?: Tier[] | null
  popular?: number | null
}

const clean = (tiers?: Tier[] | null) =>
  (tiers ?? [])
    .map((t) => ({
      quantity: Math.floor(Number(t.quantity)),
      percent: Math.min(90, Math.max(0, Number(t.percent))),
    }))
    .filter((t) => t.quantity >= 2 && t.percent > 0)
    .sort((a, b) => a.quantity - b.quantity)
    .slice(0, 3)

/** The tiers that apply to a product (empty = no quantity breaks) and which tile is «Популярний» (1-based, 0 = none). */
export function tiersFor(
  product: { volume?: VolumeRules | null } | null | undefined,
  shop?: ShopVolume | null,
) {
  const v = product?.volume
  if (v?.mode === 'off') return { tiers: [] as Tier[], popular: 0 }
  if (v?.mode === 'own') return { tiers: clean(v.tiers), popular: Number(v.popular) || 0 }
  if (shop?.enabled) return { tiers: clean(shop.tiers), popular: Number(shop.popular) || 0 }
  return { tiers: [] as Tier[], popular: 0 }
}

/** The percent off for buying `quantity` of a product. */
export const percentFor = (tiers: Tier[], quantity: number) =>
  tiers.reduce((p, t) => (quantity >= t.quantity ? t.percent : p), 0)

/** The price of one item after the discount (kopecks, rounded down to whole kopecks). */
export const eachPrice = (price: number, percent: number) =>
  Math.floor((price * (100 - percent)) / 100)

export type VolumeLine = { product: number; price: number; quantity: number; tiers: Tier[] }

/** The quantity-break discount on a cart: per product, its tier by the product's total quantity. */
export function volumeDiscount(lines: VolumeLine[]) {
  const byProduct = new Map<number, { qty: number; sum: number; tiers: Tier[] }>()
  for (const l of lines) {
    const p = byProduct.get(l.product) ?? { qty: 0, sum: 0, tiers: l.tiers }
    p.qty += l.quantity
    p.sum += l.price * l.quantity
    byProduct.set(l.product, p)
  }
  let discount = 0
  for (const p of byProduct.values()) {
    const pct = percentFor(p.tiers, p.qty)
    // Whole hryvnias, as the order engine counts it (lib/discounts/engine «volume»)
    if (pct) discount += Math.round((p.sum * pct) / 10000) * 100
  }
  return discount
}
