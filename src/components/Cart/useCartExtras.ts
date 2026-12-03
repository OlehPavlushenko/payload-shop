// Data the cart drawer needs beyond what the ecommerce plugin's cart query brings (the provider's populate
// in src/providers doesn't select compareAtPriceInUAH): the old sale prices of the products and variants in
// the cart, the upsell products (the shop's list from CheckoutSettings «Рекомендації → Кошик», else the bestsellers —
// GET /next/cart/recommend, asked once per page) and the «Рекомендуємо» side panel
// (the cart products' «Схожі товари» first, then the bestsellers, minus the cart, the drawer's upsell carousel —
// so the two never show the same product — and sold-out ones). All come from
// the Payload REST API (public read of published products/variants); the upsell is fetched once on mount, so it
// is ready before the drawer opens. Uses React state/effects and the ProductCard data shape.
'use client'

import type { ProductCardData } from '@/components/ProductCard'
import type { Product, Variant } from '@/payload-types'

import { useEffect, useMemo, useState } from 'react'

/** The cart carousel's product ids in order (asked once per page; lib/recommendations.server upsellIDs). */
let upsellRequest: Promise<number[]> | null = null
export function getUpsellIDs(): Promise<number[]> {
  upsellRequest ??= fetch('/next/cart/recommend')
    .then((r) => (r.ok ? r.json() : { upsell: [] }))
    .then((d: { upsell?: number[] }) => d.upsell ?? [])
    .catch(() => {
      upsellRequest = null
      return []
    })
  return upsellRequest
}

const CARD_FIELDS = [
  'title',
  'slug',
  'gallery',
  'priceInUAH',
  'compareAtPriceInUAH',
  'enableVariants',
  'inventory',
  'categories',
]

function query(where: Record<string, (string | number)[]>, fields: string[], depth = 0) {
  const params = new URLSearchParams({ depth: String(depth), limit: '50', pagination: 'false' })
  for (const [field, values] of Object.entries(where))
    values.forEach((v, i) => params.append(`where[${field}][in][${i}]`, String(v)))
  for (const f of fields) params.set(`select[${f}]`, 'true')
  return params.toString()
}

async function get<T>(path: string): Promise<T[]> {
  try {
    const res = await fetch(path, { credentials: 'include' })
    if (!res.ok) return []
    return ((await res.json()) as { docs: T[] }).docs ?? []
  } catch {
    return []
  }
}

/** Old prices by `p<id>` / `v<id>` for the given product and variant ids (only those on sale). */
export function useCompareAtPrices(productIDs: number[], variantIDs: number[]) {
  const [prices, setPrices] = useState<Record<string, number>>({})
  const key = `${productIDs.join(',')}|${variantIDs.join(',')}`

  useEffect(() => {
    if (!productIDs.length && !variantIDs.length) return
    let live = true
    Promise.all([
      productIDs.length
        ? get<Product>(`/api/products?${query({ id: productIDs }, ['compareAtPriceInUAH'])}`)
        : [],
      variantIDs.length
        ? get<Variant>(`/api/variants?${query({ id: variantIDs }, ['compareAtPriceInUAH'])}`)
        : [],
    ]).then(([products, variants]) => {
      if (!live) return
      const next: Record<string, number> = {}
      for (const p of products) if (p.compareAtPriceInUAH) next[`p${p.id}`] = p.compareAtPriceInUAH
      for (const v of variants) if (v.compareAtPriceInUAH) next[`v${v.id}`] = v.compareAtPriceInUAH
      setPrices((old) => ({ ...old, ...next }))
    })
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  return prices
}

/** The upsell products in the theme's order, minus those already in the cart and sold-out ones. */
export function useUpsellProducts(inCartIDs: number[]) {
  const [products, setProducts] = useState<ProductCardData[]>([])

  useEffect(() => {
    getUpsellIDs().then(async (ids) => {
      if (!ids.length) return
      const docs = await get<Product>(`/api/products?${query({ id: ids }, CARD_FIELDS, 1)}`)
      const byId = new Map(docs.map((d) => [d.id, d]))
      setProducts(ids.map((id) => byId.get(id)).filter((p): p is Product => !!p))
    })
  }, [])

  return useMemo(
    () =>
      products.filter(
        (p) => !inCartIDs.includes(p.id) && (p.enableVariants || (p.inventory ?? 0) > 0),
      ),
    [products, inCartIDs],
  )
}

/** «Рекомендуємо» beside the open drawer: the cart products' «Схожі товари», then the bestsellers (category
 * hit-products); without what's in the cart, in the drawer's upsell carousel (getUpsellIDs) or sold out; up to `limit`. Fetched when `active` turns on. */
export function useRecommended(inCartIDs: number[], active: boolean, limit = 10) {
  const [products, setProducts] = useState<ProductCardData[]>([])
  const key = inCartIDs.join(',')

  useEffect(() => {
    if (!active) return
    let live = true
    ;(async () => {
      const [cartDocs, hits, upsell] = await Promise.all([
        inCartIDs.length ? get<Product>(`/api/products?${query({ id: inCartIDs }, ['relatedProducts'])}`) : [],
        get<{ id: number }>(`/api/categories?where[slug][equals]=hit-products&depth=0&limit=1&select[slug]=true`),
        getUpsellIDs(),
      ])
      const related = cartDocs.flatMap((d) => (d.relatedProducts ?? []).map((r) => (typeof r === 'object' ? r.id : r)))
      const hitDocs = hits[0]
        ? await get<Product>(`/api/products?${query({ categories: [hits[0].id] }, ['title'])}&sort=-ratingCount`)
        : []
      const order = [...new Set([...related, ...hitDocs.map((d) => d.id)])].filter((id) => !inCartIDs.includes(id))
      if (!order.length) return live && setProducts([])
      const cards = await get<Product>(`/api/products?${query({ id: order.slice(0, 40) }, [...CARD_FIELDS, 'ratingAvg'], 1)}`)
      const byId = new Map(cards.map((c) => [c.id, c]))
      const list = order
        .map((id) => byId.get(id))
        .filter((p): p is Product => !!p && !upsell.includes(p.id) && (!!p.enableVariants || (p.inventory ?? 0) > 0))
        .slice(0, limit)
      if (live) setProducts(list)
    })()
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, active, limit])

  return products
}
