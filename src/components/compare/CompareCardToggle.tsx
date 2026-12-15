// «Порівняти» on a product card's photo (client): under the quick-view eye; on desktop it shows on hover (like the
// eye) or stays when the product is picked; on phones only once picked (the product page has the toggle). Uses
// ./CompareButton and ./store.
'use client'

import React from 'react'

import { cn } from '@/utilities/cn'

import { CompareButton } from './CompareButton'
import { useCompare, type CompareItem } from './store'

export function CompareCardToggle({ product }: { product: CompareItem }) {
  const on = useCompare().some((i) => i.id === product.id)
  return (
    <CompareButton
      className={cn(
        'absolute right-3 z-10',
        // Phones: under the heart, only when picked; desktop with a mouse: under the eye, on hover or when picked
        on
          ? 'top-14 flex [@media(hover:hover)]:md:top-[6.5rem]'
          : 'top-26 hidden opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:hover)]:md:flex',
      )}
      product={product}
    />
  )
}
