// Price label for the storefront: one amount or a range, formatted the Ukrainian way ("1 250 ₴").
// Amounts are in kopecks; the formatter is formatUAH from src/lib/currency.
import React from 'react'

import { formatUAH } from '@/lib/currency'

type BaseProps = {
  className?: string
  currencyCodeClassName?: string
  as?: 'span' | 'p'
}

type PriceFixed = {
  amount: number
  currencyCode?: string
  highestAmount?: never
  lowestAmount?: never
}

type PriceRange = {
  amount?: never
  currencyCode?: string
  highestAmount: number
  lowestAmount: number
}

type Props = BaseProps & (PriceFixed | PriceRange)

export const Price = ({
  amount,
  className,
  highestAmount,
  lowestAmount,
  as = 'p',
}: Props & React.ComponentProps<'p'>) => {
  const Element = as

  if (typeof amount === 'number') {
    return <Element className={className}>{formatUAH(amount)}</Element>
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
