// «−N%» pill over the product photo (the theme's gallery badge), for the variant chosen in the URL; nothing
// when that choice isn't on sale. Absolutely placed by its parent, so it never moves the page.
// Uses useProductSelection and lib/sale.
'use client'

import type { Product } from '@/payload-types'

import { discountPercent } from '@/lib/sale'

import { useProductSelection } from './useProductSelection'

export function SaleBadge({ product }: { product: Product }) {
  const { price, compareAt } = useProductSelection(product)
  const percent = discountPercent(price, compareAt)
  if (!percent) return null
  return (
    <span className="rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground">
      −{percent}%
    </span>
  )
}
