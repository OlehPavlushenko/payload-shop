// «✓ У вашому кошику: N · Переглянути кошик» under the product page's buy row, for the chosen variant (or the product
// without variants); «Переглянути кошик» opens the cart drawer. Its line is always reserved, so the page doesn't move
// when something is added. Client component: useCartRoom (Cart/AddToCart), openCartDrawer; lucide icon.
'use client'

import { Check } from 'lucide-react'
import React from 'react'

import { useCartRoom } from '@/components/Cart/AddToCart'
import { openCartDrawer } from '@/components/Cart/cartDrawer'
import type { Product } from '@/payload-types'
import { cn } from '@/utilities/cn'

export function InCartLine({ product }: { product: Product }) {
  const { inCart } = useCartRoom(product)
  return (
    <p aria-live="polite" className={cn('flex min-h-6 items-center gap-2 text-sm', !inCart && 'invisible')}>
      <Check aria-hidden className="size-4 text-primary" strokeWidth={2.2} />
      <span className="text-primary">У вашому кошику: {inCart}</span>
      <span aria-hidden className="text-muted-foreground">·</span>
      <button className="font-medium text-heading underline underline-offset-4 hover:text-primary" onClick={openCartDrawer} tabIndex={inCart ? 0 : -1} type="button">
        Переглянути кошик
      </button>
    </p>
  )
}
