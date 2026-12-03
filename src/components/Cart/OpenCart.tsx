// Header button that opens the cart drawer: bag icon, «Кошик» (hidden on phones) and a count badge.
// The badge sits in reserved space so the button doesn't change width when items are added.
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
      aria-label={quantity ? `Кошик, товарів: ${quantity}` : 'Кошик'}
      className={cn(
        'relative inline-flex h-11 items-center gap-2 rounded-[var(--radius)] bg-muted px-3 text-sm font-semibold text-heading transition-colors hover:bg-secondary hover:text-primary sm:px-4',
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
          'absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-[11px] font-bold text-primary-foreground transition-opacity',
          quantity ? 'opacity-100' : 'opacity-0',
        )}
      >
        {quantity || 0}
      </span>
    </button>
  )
}
