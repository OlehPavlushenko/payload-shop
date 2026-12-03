// «Більше — вигідніше» on the product page (the theme's product-quantity-breaks): tiles in a row — «1 шт.» at the
// usual price and each tier «2 шт. · −10% · 224 ₴ / шт.» — with a «Популярний» badge on the chosen one. Picking a
// tile sets the quantity; the stepper moves the choice along (the highest tier the quantity reaches). Prices
// follow the chosen variant. With an automatic discount on every unit (`promoted`, e.g. −10% on the brand) a tile
// shows the better of the two — they don't add up (one product discount per unit, as the cart counts). Nothing when the product has no tiers (lib/quantityBreaks: its own, the shop's or
// off). «Економія N%» is in the accent colour, not red (red is kept for crossed-out sale prices). Client component;
// uses formatUAH and cn.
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
  /** A unit's price after an automatic discount, if any. */
  promoted?: number | null
}

export function QuantityBreaks({ tiers, popular, price, quantity, max, onChange, promoted }: Props) {
  // Only tiers that beat the automatic discount (they don't add up) — none left: no block at all
  const useful = promoted ? tiers.filter((t) => eachPrice(price, t.percent) < promoted) : tiers
  if (!useful.length) return null
  const tiles = [{ quantity: 1, percent: 0 }, ...useful]
  // «Популярний» is set by the tile's place among all tiles (1 шт. is the first)
  const popularQty = [{ quantity: 1 }, ...tiers][popular - 1]?.quantity
  const chosen = tiles.reduce((c, t, i) => (quantity >= t.quantity ? i : c), 0)

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-semibold text-heading">Більше — вигідніше</legend>
      <div className={cn('grid gap-2', tiles.length === 2 ? 'grid-cols-2' : tiles.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4')}>
        {tiles.map((t, i) => {
          const off = t.quantity > max
          const each = Math.min(eachPrice(price, t.percent), promoted ?? Infinity)
          const saved = price > 0 ? Math.round((1 - each / price) * 100) : 0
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
              {t.quantity === popularQty && (
                <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-primary-foreground">
                  Популярний
                </span>
              )}
              <span className="text-[15px] font-semibold text-heading">{t.quantity} шт.</span>
              <span className={cn('text-xs', saved ? 'font-semibold text-primary' : 'text-muted-foreground')}>
                {saved ? (t.percent ? `Економія ${saved}%` : `Акція −${saved}%`) : 'Звичайна ціна'}
              </span>
              <span className="text-sm text-heading tabular-nums">
                {formatUAH(each)}
                {t.quantity > 1 && <span className="text-xs text-muted-foreground"> / шт.</span>}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
