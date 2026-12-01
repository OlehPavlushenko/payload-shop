// Stock line under the options: a green dot «В наявності, відправимо швидко», «Залишилось N шт.» when few
// are left, or a grey «Немає в наявності». One fixed-height line, so switching variants doesn't move the
// page. Uses useProductSelection (selected variant from the URL).
'use client'

import type { Product } from '@/payload-types'

import { cn } from '@/utilities/cn'

import { useProductSelection } from './useProductSelection'

export const StockIndicator: React.FC<{ product: Product }> = ({ product }) => {
  const { inventory } = useProductSelection(product)
  const inStock = inventory > 0

  return (
    <p aria-live="polite" className="flex h-6 items-center gap-2 text-sm text-foreground">
      <span
        aria-hidden
        className={cn(
          'size-2 shrink-0 rounded-full',
          inStock ? 'bg-primary ring-4 ring-primary/15' : 'bg-muted-foreground/60',
        )}
      />
      {!inStock
        ? 'Немає в наявності'
        : inventory < 10
          ? `Залишилось ${inventory} шт., відправимо швидко`
          : 'В наявності, відправимо швидко'}
    </p>
  )
}
