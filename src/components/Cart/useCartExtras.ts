// Data the cart drawer needs beyond what the ecommerce plugin's cart query brings (the provider's populate
// in src/providers doesn't select compareAtPriceInUAH): the old sale prices of the products and variants in
// the cart, and the upsell products (the theme's settings upsell_products, by slug). Both come from the
// Payload REST API (public read of published products/variants); the upsell is fetched once on mount, so it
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
