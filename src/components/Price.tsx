// Price label for the storefront: one amount or a range, formatted the Ukrainian way ("1 250 ₴"), and for
// one amount an optional old price (compareAtAmount) crossed out after it when it is a sale.
// Amounts are in kopecks; uses formatUAH from src/lib/currency and saleCompareAt from src/lib/sale.
import React from 'react'

import { formatUAH } from '@/lib/currency'
import { saleCompareAt } from '@/lib/sale'

type BaseProps = {
  className?: string
  currencyCodeClassName?: string
  as?: 'span' | 'p'
}

type PriceFixed = {
  amount: number
  /** Old price; shown crossed out when above `amount`. */
  compareAtAmount?: number | null
  currencyCode?: string
  highestAmount?: never
  lowestAmount?: never
}

type PriceRange = {
  amount?: never
  compareAtAmount?: never
  currencyCode?: string
  highestAmount: number
  lowestAmount: number
}

type Props = BaseProps & (PriceFixed | PriceRange)

export const Price = ({
  amount,
  compareAtAmount,
  className,
  highestAmount,
  lowestAmount,
  as = 'p',
}: Props & React.ComponentProps<'p'>) => {
  const Element = as

  if (typeof amount === 'number') {
    const old = saleCompareAt(amount, compareAtAmount)
    return (
      <Element className={className}>
        {old ? <span className="text-sale">{formatUAH(amount)}</span> : formatUAH(amount)}
        {old && (
          <s className="ml-2 text-[0.85em] font-normal text-muted-foreground">
            <span className="sr-only">Звичайна ціна </span>
            {formatUAH(old)}
          </s>
        )}
      </Element>
    )
  }

  if (highestAmount && highestAmount !== lowestAmount) {
    return (
      <Element className={className}>
        {`${formatUAH(lowestAmount)} – ${formatUAH(highestAmount)}`}
      </Element>
    )
  }

  if (lowestAmount) {
    return <Element className={className}>{formatUAH(lowestAmount)}</Element>
  }

  return null
}
