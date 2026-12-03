// Data the cart drawer needs beyond what the ecommerce plugin's cart query brings (the provider's populate
// in src/providers doesn't select compareAtPriceInUAH): the old sale prices of the products and variants in
// the cart, the upsell products (the theme's settings upsell_products, by slug) and the «Рекомендуємо» side panel
// (the cart products' «Схожі товари» first, then the bestsellers, minus the cart, the drawer's upsell carousel —
// so the two never show the same product — and sold-out ones). All come from
// the Payload REST API (public read of published products/variants); the upsell is fetched once on mount, so it
// is ready before the drawer opens. Uses React state/effects and the ProductCard data shape.
'use client'

import type { ProductCardData } from '@/components/ProductCard'
import type { Product, Variant } from '@/payload-types'

import { useEffect, useMemo, useState } from 'react'

/** BioHarmony theme: Theme settings > Cart > Upsell products. */
export const UPSELL_SLUGS = [
  'kolagen-active-morskyi-kolagen',
  'anti-age-code',
  'healthy-detox-box',
  'express-detox-box',
  'melanin-plus',
]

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
    get<Product>(`/api/products?${query({ slug: UPSELL_SLUGS }, CARD_FIELDS, 1)}`).then((docs) => {
      const bySlug = new Map(docs.map((d) => [d.slug, d]))
      setProducts(UPSELL_SLUGS.map((s) => bySlug.get(s)).filter((p): p is Product => !!p))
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
 * hit-products); without what's in the cart, in the drawer's upsell carousel (UPSELL_SLUGS) or sold out; up to `limit`. Fetched when `active` turns on. */
export function useRecommended(inCartIDs: number[], active: boolean, limit = 10) {
  const [products, setProducts] = useState<ProductCardData[]>([])
  const key = inCartIDs.join(',')

  useEffect(() => {
    if (!active) return
    let live = true
    ;(async () => {
      const [cartDocs, hits] = await Promise.all([
        inCartIDs.length ? get<Product>(`/api/products?${query({ id: inCartIDs }, ['relatedProducts'])}`) : [],
        get<{ id: number }>(`/api/categories?where[slug][equals]=hit-products&depth=0&limit=1&select[slug]=true`),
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
        .filter((p): p is Product => !!p && !UPSELL_SLUGS.includes(p.slug ?? '') && (!!p.enableVariants || (p.inventory ?? 0) > 0))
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
