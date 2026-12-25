// The cart's lines and what is counted from them, shared by the drawer (./CartModal), the set cards (./CartSets), the
// checkout's summary (components/checkout) and the product page's sticky bar: useCartLines (price, old price, sets,
// «Більше — вигідніше»), pricingItems (the body for POST /next/cart/price), discountRowsOf (the summary's discount
// rows), lineImage and lineOptions. Uses lib/sale, lib/quantityBreaks, the shop settings (useShopVolume),
// useBundleDiscount and useCompareAtPrices.
import { optionText } from '@/lib/swatch'
import type { Cart, Media, Product, Variant } from '@/payload-types'

import { useBundleDiscount } from '@/components/bundles/useBundles'
import type { CartPrice } from '@/lib/discounts/cartPricing'
import { tiersFor, volumeDiscount } from '@/lib/quantityBreaks'
import { saleCompareAt } from '@/lib/sale'
import { useShopVolume } from '@/providers/ShopSettings'
import { useMemo } from 'react'

import type { CartItem } from './index'
import { useCompareAtPrices } from './useCartExtras'

const idOf = (v: unknown) =>
  v && typeof v === 'object' ? (v as { id: number }).id : typeof v === 'number' ? v : undefined

/** Lines of the cart with their price and old (compare-at) price; shared by the drawer and the checkout. */
export function useCartLines(cart: Cart | undefined) {
  const items = useMemo(
    () => (cart?.items ?? []).filter((item) => item.product && typeof item.product === 'object'),
    [cart],
  )
  const productIDs = useMemo(
    () => [...new Set(items.map((i) => idOf(i.product)).filter((x): x is number => !!x))].sort(),
    [items],
  )
  const variantIDs = useMemo(
    () => [...new Set(items.map((i) => idOf(i.variant)).filter((x): x is number => !!x))].sort(),
    [items],
  )
  const compareAt = useCompareAtPrices(productIDs, variantIDs)

  const lines = items.map((item) => {
    const product = item.product as Product
    const variant =
      item.variant && typeof item.variant === 'object' ? (item.variant as Variant) : null
    const price = (variant ? variant.priceInUAH : product.priceInUAH) ?? 0
    const old = saleCompareAt(
      price,
      variant ? compareAt[`v${variant.id}`] : compareAt[`p${product.id}`],
    )
    return { item, product, variant, price, old }
  })

  const totalQuantity = items.reduce((sum, item) => sum + (item.quantity || 0), 0)
  const subtotal = cart?.subtotal ?? 0
  const savings = lines.reduce(
    (sum, l) => sum + (l.old ? (l.old - l.price) * (l.item.quantity || 0) : 0),
    0,
  )
  // «Збери свій набір» (lib/bundles): the buyer's sets, as the order will count them
  const sets = useBundleDiscount(
    lines.map((l) => ({
      product: l.product.id,
      variant: l.variant?.id ?? null,
      price: l.price,
      quantity: l.item.quantity || 0,
    })),
  )
  // «Більше — вигідніше» (lib/quantityBreaks) on the units outside the sets, as the order will count it
  const shopVolume = useShopVolume()
  const inSets = new Map(sets.used)
  const volume = volumeDiscount(
    lines.map((l) => {
      const q = l.item.quantity || 0
      const taken = Math.min(q, inSets.get(l.product.id) ?? 0)
      inSets.set(l.product.id, (inSets.get(l.product.id) ?? 0) - taken)
      return {
        product: l.product.id,
        price: l.price,
        quantity: q - taken,
        tiers: tiersFor(l.product, shopVolume).tiers,
      }
    }),
  )
  return {
    items,
    lines,
    productIDs,
    totalQuantity,
    subtotal,
    savings,
    volume,
    bundle: sets.discount,
    bundleGroups: sets.groups,
    bundlePartial: sets.partial,
    bundleClaims: sets.claims,
  }
}

/** The cart lines as the pricing endpoint takes them. */
export function pricingItems(
  lines: { product: Product; variant: Variant | null; item: CartItem }[],
) {
  return lines.map((l) => ({
    product: l.product.id,
    variant: l.variant?.id ?? null,
    quantity: l.item.quantity || 0,
  }))
}

type BundleGroupRow = {
  slug: string
  title: string
  count: number
  percent: number
  discount: number
  claim: number
}

/** The discount rows of the summary: the engine's (a set shown per group as the builder counts it), or before its
 * first answer the sets and «Більше — вигідніше» counted in the browser. */
export function discountRowsOf(p: CartPrice | null, groups: BundleGroupRow[], volume: number) {
  // The engine's sets when it has answered (they match the cards), else the ones counted here
  const list: {
    slug: string
    title: string
    count: number
    percent: number
    discount: number
    claim: number
  }[] = p?.sets
    ? p.sets.map((s) => ({
        slug: s.slug,
        title: s.title,
        count: s.lines.length,
        percent: s.percent,
        discount: s.lines.reduce((x, l) => x + l.amount, 0),
        claim: s.claim,
      }))
    : groups
  // Two sets of one builder: «… (2-й набір)» so the rows don't look doubled
  const named = list.map((g, i) => {
    const nth = list.slice(0, i + 1).filter((x) => x.slug === g.slug).length
    return {
      id: `set-${g.slug}-${g.claim}`,
      label: `${g.title}${nth > 1 ? ` (${nth}-й)` : ''}: ${g.count} шт. −${g.percent}%`,
      amount: g.discount,
    }
  })
  // A set without a discount is a card in the cart, not a «−0 ₴» row
  const setRows = named.filter((x) => x.amount > 0)
  if (!p)
    return [
      ...setRows,
      ...(volume > 0 ? [{ id: 'volume', label: 'Більше — вигідніше', amount: volume }] : []),
    ]
  return p.rows.flatMap((r) => {
    if (
      r.id === 'bundle' &&
      setRows.length &&
      setRows.reduce((s, x) => s + x.amount, 0) === r.amount
    )
      return setRows
    return [{ id: r.id, label: r.label, amount: r.amount }]
  })
}

const media = (m: unknown) => (m && typeof m === 'object' ? (m as Media) : undefined)

/** The variant's own photo (gallery item tied to one of its options), else the first photo. */
export function lineImage(product: Product, variant: Variant | null) {
  const variantOptionIDs = (variant?.options ?? []).map((o) => (typeof o === 'object' ? o.id : o))
  const variantImage = product.gallery?.find((g) => {
    const id =
      g.variantOption && typeof g.variantOption === 'object' ? g.variantOption.id : g.variantOption
    return id != null && variantOptionIDs.includes(id)
  })
  return (
    media(variantImage?.image) ?? media(product.gallery?.[0]?.image) ?? media(product.meta?.image)
  )
}

/** «Чорний / 500 мл»; with the types' names (useVariantDisplay typeLabel) a part's colour says what it is:
 * «Колір коробки: рожева». */
export const lineOptions = (
  variant: Variant | null,
  typeLabel?: (id?: number | null) => string | null,
) =>
  (variant?.options ?? [])
    .map((o) => {
      if (typeof o !== 'object') return null
      const type = typeof o.variantType === 'object' ? o.variantType?.id : o.variantType
      return optionText(typeLabel?.(type), o.label)
    })
    .filter(Boolean)
    .join(' / ')
