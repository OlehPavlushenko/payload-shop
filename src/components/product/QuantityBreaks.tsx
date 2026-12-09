// «Більше — вигідніше» on the product page (the theme's product-quantity-breaks): compact two-line tiles in a row —
// «1 шт.» and its price, each tier «2 шт. [−10%]» over «224 ₴ / шт.» — a small «Хіт» badge on the tier the shop
// marks as popular, «економія до N%» beside the heading (the tiles used to be three lines with a big badge: too
// heavy beside the buy button). Picking a
// tile sets the quantity; the stepper moves the choice along (the highest tier the quantity reaches). Prices
// follow the chosen variant. With an automatic discount on every unit (`promoted`, e.g. −10% on the brand) a tile
// shows the better of the two — they don't add up (one product discount per unit, as the cart counts). Nothing when the product has no tiers (lib/quantityBreaks: its own, the shop's or
// off). The «−N%» chips are in the accent colour, not red (red is kept for crossed-out sale prices). `bare` drops the
// heading (./PurchaseOptions puts the tiles under its own switch) and, with no tiers, shows plain «1 / 2 / 3 шт.» tiles
// so the row keeps its height. TILE / TILE_ON are the tile look PurchaseOptions shares. Client component; uses formatUAH and cn.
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
  /** No heading; plain 1–3 tiles when there are no tiers (inside ./PurchaseOptions). */
  bare?: boolean
}

export const TILE =
  'relative flex cursor-pointer flex-col justify-center gap-0.5 rounded-[var(--radius)] border border-border bg-card px-2 py-2 lg:px-2.5 min-h-[3.75rem] transition-colors hover:border-primary/60 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50'
export const TILE_ON = 'border-primary bg-primary/5 shadow-[inset_0_0_0_1px_var(--primary)]'

export function QuantityBreaks({ tiers, popular, price, quantity, max, onChange, promoted, bare }: Props) {
  // Only tiers that beat the automatic discount (they don't add up) — none left: no block at all
  const useful = promoted ? tiers.filter((t) => eachPrice(price, t.percent) < promoted) : tiers
  if (!useful.length && !bare) return null
  const tiles = useful.length ? [{ quantity: 1, percent: 0 }, ...useful] : [1, 2, 3].map((q) => ({ quantity: q, percent: 0 }))
  // «Популярний» is set by the tile's place among all tiles (1 шт. is the first)
  const popularQty = [{ quantity: 1 }, ...tiers][popular - 1]?.quantity
  const chosen = tiles.reduce((c, t, i) => (quantity >= t.quantity ? i : c), 0)

  const best = Math.max(...tiles.map((t) => (price > 0 ? Math.round((1 - Math.min(eachPrice(price, t.percent), promoted ?? Infinity) / price) * 100) : 0)))

  return (
    <fieldset className="flex flex-col">
      <legend className={cn('mb-2 flex w-full items-baseline justify-between gap-3 text-sm font-semibold text-heading', bare && 'sr-only')}>
        Більше — вигідніше
        {best > 0 && <span className="text-xs font-medium text-muted-foreground">економія до {best}%</span>}
      </legend>
      <div className={cn('grid gap-2', tiles.length === 2 ? 'grid-cols-2' : tiles.length === 3 ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4')}>
        {tiles.map((t, i) => {
          const off = t.quantity > max
          const each = Math.min(eachPrice(price, t.percent), promoted ?? Infinity)
          const saved = price > 0 ? Math.round((1 - each / price) * 100) : 0
          return (
            <label
              className={cn(
                TILE,
                chosen === i && TILE_ON,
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
                <span className="absolute -top-2 right-2 rounded-full bg-primary px-1.5 py-px text-[10px] leading-4 font-semibold whitespace-nowrap text-primary-foreground">
                  Хіт
                </span>
              )}
              {/* In a narrow column (tablet) the badge and «/ шт.» move to the next line whole, never «3 / шт.» split */}
              <span className="flex flex-wrap items-center gap-x-1 gap-y-0.5 text-sm font-semibold text-heading lg:gap-x-1.5">
                <span className="whitespace-nowrap">{t.quantity} шт.</span>
                {saved > 0 && (
                  <span
                    className="rounded-full bg-primary/10 px-1 text-[10px] leading-[18px] font-semibold text-primary tabular-nums lg:px-1.5 lg:text-[11px]"
                    title={t.percent ? `Економія ${saved}%` : `Акція −${saved}%`}
                  >
                    −{saved}%
                  </span>
                )}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {/* Whole hryvnias: «1 877,20 ₴ / шт.» didn't fit a phone tile; the cart counts the exact sum */}
                <span className="whitespace-nowrap">{formatUAH(Math.round((useful.length ? each : each * t.quantity) / 100) * 100)}</span>
                {t.quantity > 1 && useful.length > 0 && <span className="whitespace-nowrap"> / шт.</span>}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
