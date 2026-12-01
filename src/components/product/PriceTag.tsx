// Price with its sale state, like the theme's snippets/price: the current price (red when on sale), the old
// price crossed out (with a hidden «Звичайна ціна» for screen readers) and an optional red «−N%» pill.
// Sizes: lg (product page), md (product cards), sm (cart lines, «Часто купують разом»). Everything sits on
// one line, so a variant switching sale on and off never moves the page. Uses formatUAH and lib/sale.
import React from 'react'

import { formatUAH } from '@/lib/currency'
import { discountPercent, saleCompareAt } from '@/lib/sale'
import { cn } from '@/utilities/cn'

type Props = {
  price?: number | null
  compareAt?: number | null
  size?: 'lg' | 'md' | 'sm'
  /** Show «−N%» after the old price. */
  badge?: boolean
  /** Text before the price, e.g. «від». */
  prefix?: string
  className?: string
}

const SIZES = {
  lg: {
    current: 'font-heading text-[28px] leading-9 font-semibold tracking-tight',
    compare: 'text-[15px]',
    gap: 'gap-x-2.5',
  },
  md: { current: 'text-[15px] leading-6 font-semibold', compare: 'text-[13px]', gap: 'gap-x-2' },
  sm: { current: 'text-sm leading-5 font-semibold', compare: 'text-xs', gap: 'gap-x-1.5' },
}

export function PriceTag({ price, compareAt, size = 'md', badge, prefix, className }: Props) {
  if (typeof price !== 'number') return null
  const old = saleCompareAt(price, compareAt)
  const percent = discountPercent(price, compareAt)
  const s = SIZES[size]

  return (
    <span className={cn('flex flex-wrap items-center tabular-nums', s.gap, className)}>
      <span className={cn(s.current, old ? 'text-sale' : 'text-heading')}>
        {prefix && <span className="font-normal text-muted-foreground">{prefix} </span>}
        {formatUAH(price)}
      </span>
      {old && (
        <s className={cn('text-muted-foreground decoration-1', s.compare)}>
          <span className="sr-only">Звичайна ціна </span>
          {formatUAH(old)}
        </s>
      )}
      {old && badge && percent > 0 && (
        <span className="rounded-full bg-sale px-2 py-0.5 text-xs leading-4 font-bold text-white dark:text-background">
          −{percent}%
        </span>
      )}
    </span>
  )
}
