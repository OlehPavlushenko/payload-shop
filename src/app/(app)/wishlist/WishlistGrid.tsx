// The saved products on /wishlist: reads the browser wishlist (components/Wishlist), fetches those products
// from the REST API (/api/products, published only, card fields) and shows them as ProductCards with a heart to
// remove each, newest first. While loading: skeleton cards; empty: «В обраному поки порожньо» with a button to
// the catalogue. Skeleton, grid and empty box share a minimum height, so the page doesn't jump. `compact`: at most
// 3 per row (inside the cabinet).
'use client'

import { Heart } from 'lucide-react'
import Link from 'next/link'
import React, { useEffect, useState } from 'react'

import { ProductCard } from '@/themes/active/ProductCard'
import { type ProductCardData } from '@/components/ProductCard'
import { Button } from '@/components/ui/button'
import { useWishlist, WishlistButton } from '@/components/Wishlist'
import { useMounted } from '@/utilities/useBrowser'

const FIELDS = [
  'title',
  'slug',
  'gallery',
  'categories',
  'priceInUAH',
  'enableVariants',
  'inventory',
]

function Skeleton({ count, grid }: { count: number; grid: string }) {
  return (
    <ul
      aria-hidden
      className={grid}
    >
      {Array.from({ length: count }, (_, i) => (
        <li key={i}>
          <div className="aspect-square animate-pulse rounded-[var(--radius)] bg-muted motion-reduce:animate-none" />
          <div className="mt-3 h-4 w-4/5 rounded bg-muted" />
          <div className="mt-2 h-4 w-1/3 rounded bg-muted" />
        </li>
      ))}
    </ul>
  )
}

export function WishlistGrid({ compact = false }: { compact?: boolean }) {
  // In the cabinet's narrower column: at most 3 per row
  const grid = `grid min-h-[320px] grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 md:gap-x-6 ${compact ? '' : 'xl:grid-cols-4'}`
  const items = useWishlist()
  const mounted = useMounted()
  const [fetched, setFetched] = useState<ProductCardData[] | null>(null)
  const ids = items.map((i) => i.id).join(',')
  // An empty list needs no request
  const products = ids ? fetched : []

  useEffect(() => {
    if (!mounted || !ids) return
    const ctrl = new AbortController()
    const qs = new URLSearchParams({ depth: '1', limit: '100', 'where[id][in]': ids })
    for (const f of FIELDS) qs.set(`select[${f}]`, 'true')
    fetch(`/api/products?${qs.toString()}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : { docs: [] }))
      .then((d: { docs: ProductCardData[] }) => setFetched(d.docs))
      .catch(() => {})
    return () => ctrl.abort()
  }, [ids, mounted])

  if (!mounted || products === null)
    return <Skeleton count={Math.min(Math.max(items.length, 4), 8)} grid={grid} />

  // Wishlist order (newest first); products that no longer exist are skipped.
  const shown = items
    .map((i) => products.find((p) => String(p.id) === String(i.id)))
    .filter((p): p is ProductCardData => !!p)

  if (!items.length || !shown.length) {
    return (
      <div className="mx-auto flex min-h-[320px] max-w-xl flex-col items-center justify-center rounded-[var(--radius)] bg-muted px-6 py-12 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-background text-primary">
          <Heart aria-hidden className="size-6" strokeWidth={1.8} />
        </span>
        <h2 className="mt-5 text-xl">В обраному поки порожньо</h2>
        <p className="mt-2 text-muted-foreground">
          Натисніть сердечко на товарі, щоб зберегти його тут.
        </p>
        <Button asChild className="mt-6">
          <Link href="/shop">Продовжити покупки</Link>
        </Button>
      </div>
    )
  }

  return (
    <ul className={grid}>
      {shown.map((p, i) => (
        <li key={p.id} className="relative">
          <ProductCard priority={i < 4} product={p} />
          <WishlistButton
            className="absolute top-3 right-3"
            product={{ id: p.id, slug: p.slug ?? '', title: p.title }}
          />
        </li>
      ))}
    </ul>
  )
}
