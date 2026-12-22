// Header button that opens the cart drawer: bag icon, «Кошик» (hidden on phones) and a count badge.
// The badge sits in reserved space so the button doesn't change width when items are added.
// Filled in the site's green (green = choosing; red is for discounts and the order buttons, checkout/orderCta); the count is a white dot.
import { ShoppingBag } from 'lucide-react'
import React from 'react'

import { cn } from '@/utilities/cn'

export function OpenCartButton({
  className,
  quantity,
  ...rest
}: {
  className?: string
  quantity?: number
} & React.ComponentProps<'button'>) {
  return (
    <button
      type="button"
      data-cart-button=""
      data-early="cart"
      aria-label={quantity ? `Кошик, товарів: ${quantity}` : 'Кошик'}
      className={cn(
        'relative inline-flex h-11 items-center gap-2 rounded-(--btn-radius) bg-primary px-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover sm:px-4',
        className,
      )}
      {...rest}
    >
      <ShoppingBag className="size-5" strokeWidth={1.75} />
      <span className="hidden sm:inline">Кошик</span>
      <span
        aria-hidden
        data-cart-badge=""
        className={cn(
          'absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-background px-1 text-[11px] font-bold text-primary ring-1 ring-primary transition-opacity',
          quantity ? 'opacity-100' : 'opacity-0',
        )}
      >
        {quantity || 0}
      </span>
    </button>
  )
}
