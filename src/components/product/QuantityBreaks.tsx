// «Більше — вигідніше» on the product page (the theme's product-quantity-breaks): tiles in a row — «1 шт.» at the
// usual price and each tier «2 шт. · −10% · 224 ₴ / шт.» — with a «Популярний» badge on the chosen one. Picking a
// tile sets the quantity; the stepper moves the choice along (the highest tier the quantity reaches). Prices
// follow the chosen variant. Nothing when the product has no tiers (lib/quantityBreaks: its own, the shop's or
// off). Client component; uses formatUAH and cn.
'use client'

import React from 'react'

import { formatUAH } from '@/lib/currency'
import { eachPrice, type Tier } from '@/lib/quantityBreaks'
import { cn } from '@/utilities/cn'

type Props = {
  tiers: Tier[]
  popular: number
  price: number
  quantity: number
  max: number
  onChange: (q: number) => void
}

export function QuantityBreaks({ tiers, popular, price, quantity, max, onChange }: Props) {
  if (!tiers.length) return null
  const tiles = [{ quantity: 1, percent: 0 }, ...tiers]
  const chosen = tiles.reduce((c, t, i) => (quantity >= t.quantity ? i : c), 0)

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold text-heading">Більше — вигідніше</legend>
      <div className={cn('grid gap-2', tiles.length === 2 ? 'grid-cols-2' : tiles.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4')}>
        {tiles.map((t, i) => {
          const off = t.quantity > max
          return (
            <label
              className={cn(
                'relative flex cursor-pointer flex-col gap-0.5 rounded-[var(--radius)] border border-border bg-card px-3 pt-4 pb-3 text-center transition-colors hover:border-primary/60 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50',
                chosen === i && 'border-primary bg-primary/5 shadow-[inset_0_0_0_1px_var(--primary)]',
                off && 'cursor-not-allowed opacity-50',
              )}
              key={t.quantity}
            >
              <input
                checked={chosen === i}
                className="sr-only"
                disabled={off}
                name="quantity-break"
                onChange={() => onChange(t.quantity)}
                type="radio"
                value={t.quantity}
              />
              {popular === i + 1 && (
                <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-primary-foreground">
                  Популярний
                </span>
              )}
              <span className="text-[15px] font-semibold text-heading">{t.quantity} шт.</span>
              <span className={cn('text-xs', t.percent ? 'font-semibold text-sale' : 'text-muted-foreground')}>
                {t.percent ? `Економія ${t.percent}%` : 'Звичайна ціна'}
              </span>
              <span className="text-sm text-heading tabular-nums">
                {formatUAH(eachPrice(price, t.percent))}
                {t.quantity > 1 && <span className="text-xs text-muted-foreground"> / шт.</span>}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
