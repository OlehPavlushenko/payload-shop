// The cart button at the right end of the desktop menu row, shown only while the header is compact (scrolled down:
// the logo row has slid away and the menu row stays — StickyHeader sets data-compact on <header>). The bag, «Кошик»
// and the count as a pill inside the button (the row touches the top of the screen, so no badge above it); a click
// opens the same drawer (Cart/cartDrawer openCartDrawer) without taking focus (focus in the header would bring the
// whole header back). Not a fly-to-cart target. Uses the ecommerce plugin's useCart and lucide icons.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { ShoppingBag } from 'lucide-react'
import React from 'react'

import { openCartDrawer } from '@/components/Cart/cartDrawer'

export function CompactCart() {
  const { cart } = useCart()
  const quantity = (cart?.items ?? []).reduce((sum, item) => sum + (item.quantity || 0), 0)
  return (
    <button
      aria-label={quantity ? `Кошик, товарів: ${quantity}` : 'Кошик'}
      className="inline-flex h-9 items-center gap-2 rounded-[var(--radius)] bg-muted px-3 text-sm font-semibold text-heading transition-colors hover:bg-secondary hover:text-primary"
      onClick={openCartDrawer}
      onMouseDown={(e) => e.preventDefault()}
      tabIndex={-1}
      type="button"
    >
      <ShoppingBag className="size-[18px]" strokeWidth={1.75} />
      Кошик
      {quantity > 0 && (
        <span className="grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground tabular-nums">
          {quantity}
        </span>
      )}
    </button>
  )
}
