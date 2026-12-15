// Stock line under the options: a green dot «В наявності, відправимо швидко», an amber «Лише N шт.» when
// LOW_STOCK or fewer are left (the theme's low_stock setting: 5), or a grey «Немає в наявності». One fixed-height line, so switching variants doesn't move the
// page. Uses useProductSelection (selected variant from the URL).
'use client'

import type { Product } from '@/payload-types'

import { cn } from '@/utilities/cn'

import { useProductSelection } from './useProductSelection'
import { LOW_STOCK } from '@/lib/stock'

/** From this many left the line says «Лише N шт.» (theme setting low_stock). */
export { LOW_STOCK }

export const StockIndicator: React.FC<{ product: Product }> = ({ product }) => {
  const { inventory } = useProductSelection(product)
  const inStock = inventory > 0
  const low = inStock && inventory <= LOW_STOCK

  return (
    <p aria-live="polite" className="flex h-6 items-center gap-2 text-sm text-foreground">
      {/* An 18 px icon column, as the guarantee and delivery lines under it */}
      <span aria-hidden className="flex size-4.5 shrink-0 items-center justify-center">
        <span
          aria-hidden
          className={cn(
            'size-2 shrink-0 rounded-full',
            !inStock
              ? 'bg-muted-foreground/60'
              : low
                ? 'bg-chart-3 ring-4 ring-chart-3/20'
                : 'bg-primary ring-4 ring-primary/15',
          )}
        />
      </span>
      {!inStock
        ? 'Немає в наявності'
        : low
          ? `Лише ${inventory} шт. — встигніть замовити`
          : 'В наявності, відправимо швидко'}
    </p>
  )
}
