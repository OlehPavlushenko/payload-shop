// «Більше — вигідніше» on the product page (the theme's product-quantity-breaks): compact two-line tiles in a row —
// «1 шт.» and its price, each tier «2 шт. [−10%]» over «224 ₴ / шт.» — a small «Хіт» badge on the tier the shop
// marks as popular, «економія до N%» beside the heading (the tiles used to be three lines with a big badge: too
// heavy beside the buy button). Picking a
// tile sets the quantity; the stepper moves the choice along (the highest tier the quantity reaches). Prices
// follow the chosen variant. With an automatic discount on every unit (`promoted`, e.g. −10% on the brand) a tile
// shows the better of the two — they don't add up (one product discount per unit, as the cart counts). With «2+1» or
// «2-й −50%» (`group`) a tile counts it too: three toothpastes show the price the cart will ask. Nothing when the product has no tiers (lib/quantityBreaks: its own, the shop's or
// off). The «−N%» chips are in the accent colour, not red (red is kept for crossed-out sale prices). `bare` drops the
// heading (./PurchaseOptions puts the tiles under its own switch) and, with no tiers, shows plain «1 / 2 / 3 шт.» tiles
// so the row keeps its height. TILE / TILE_ON are the tile look PurchaseOptions shares. With `packDays` (a consumable with
// «Вистачає на …», unless the shop shows pieces: providers/ShopSettings useCourse) the same choice is «Курс прийому»:
// one row per option — «Курс 60 днів [−5%]» over «2 уп. · 14 ₴ / день», the sum (and the full one crossed) on the right,
// «Найвигідніше» on the lowest price per day (lib/course); 1 / 2 / 3 packs when the product has no tiers. CourseRow /
// ROW are that row's look (PurchaseOptions draws its plans the same way). Client component; uses formatUAH and cn.
'use client'

import React from 'react'

import { formatUAH } from '@/lib/currency'
import { bestTile, courseDays, perDayText } from '@/lib/course'
import { groupSum, type PromoGroup } from '@/lib/discounts/promoBadges'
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
  /** «2+1» / «2-й −50%» on this product, if any. */
  group?: PromoGroup | null
  /** No heading; plain 1–3 tiles when there are no tiers (inside ./PurchaseOptions). */
  bare?: boolean
  /** Days one pack lasts: the «Курс прийому» rows instead of tiles. */
  packDays?: number | null
}

/** A unit's price in a tile: the best of its tier, the automatic discount and «2+1» / «N-й». */
const tileEach = (
  { price, promoted, group, tiers }: Pick<Props, 'price' | 'promoted' | 'group' | 'tiers'>,
  t: Tier,
) =>
  group
    ? groupSum(group, price, t.quantity, tiers) / t.quantity
    : Math.min(eachPrice(price, t.percent), promoted ?? Infinity)

export const TILE =
  'relative flex cursor-pointer flex-col justify-center gap-0.5 rounded-lg border border-border bg-card px-2 py-2 lg:px-2.5 min-h-15 transition-colors hover:border-primary/60 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50'
export const TILE_ON = 'border-primary bg-primary/5 shadow-[inset_0_0_0_1px_var(--primary)]'
export const ROW =
  'relative flex h-14 cursor-pointer items-center gap-3 rounded-lg border border-border bg-card pr-3.5 pl-3 transition-colors hover:border-primary/60 has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50'
/** Height of n course rows with their gaps (PurchaseOptions keeps both states this tall). */
export const rowsHeight = (n: number) => `calc(${n} * 3.5rem + ${Math.max(0, n - 1)} * 0.5rem)`

/** One «Курс прийому» / plan row: a radio dot, the title (+ a chip), a muted line, the sum on the right, a badge. */
export function CourseRow({
  checked,
  disabled,
  name,
  onSelect,
  title,
  chip,
  sub,
  sum,
  full,
  badge,
}: {
  checked: boolean
  disabled?: boolean
  name: string
  onSelect: () => void
  title: string
  chip?: string | null
  sub: React.ReactNode
  sum: number
  full?: number | null
  badge?: string | null
}) {
  return (
    <label className={cn(ROW, checked && TILE_ON, disabled && 'cursor-not-allowed opacity-50')}>
      <input
        checked={checked}
        className="sr-only"
        disabled={disabled}
        name={name}
        onChange={onSelect}
        type="radio"
      />
      <span
        aria-hidden
        className={cn(
          'flex size-4.5 shrink-0 items-center justify-center rounded-full border-[1.5px]',
          checked ? 'border-primary' : 'border-input',
        )}
      >
        {checked && <span className="size-2.5 rounded-full bg-primary" />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-sm font-semibold text-heading">
          <span className="whitespace-nowrap">{title}</span>
          {chip && (
            <span className="rounded-full bg-primary/10 px-1.5 text-[11px] leading-4.5 font-semibold text-(--brand-ink) tabular-nums">
              {chip}
            </span>
          )}
        </span>
        {/* The badge sits in the second line: beside the title and the chip it wrapped into a third one (narrow column) */}
        <span className="flex items-center gap-x-1.5 text-xs text-muted-foreground tabular-nums">
          <span>{sub}</span>
          {badge && (
            <span className="rounded-full bg-primary px-1.5 text-[11px] leading-4 font-semibold whitespace-nowrap text-primary-foreground">
              {badge}
            </span>
          )}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end tabular-nums">
        <span className="text-sm font-semibold whitespace-nowrap text-heading">
          {formatUAH(Math.round(sum / 100) * 100)}
        </span>
        {full != null && full > sum && (
          <span className="text-xs whitespace-nowrap text-muted-foreground line-through">
            {formatUAH(Math.round(full / 100) * 100)}
          </span>
        )}
      </span>
    </label>
  )
}

export function QuantityBreaks({
  tiers,
  popular,
  price,
  quantity,
  max,
  onChange,
  promoted,
  group,
  bare,
  packDays,
}: Props) {
  // Only tiers that beat the automatic discount (they don't add up) — none left: no block at all
  const useful = promoted ? tiers.filter((t) => eachPrice(price, t.percent) < promoted) : tiers
  if (packDays)
    return (
      <Course
        {...{
          useful,
          tiers,
          popular,
          price,
          quantity,
          max,
          onChange,
          promoted,
          group,
          bare,
          packDays,
        }}
      />
    )
  if (!useful.length && !bare) return null
  const tiles = useful.length
    ? [{ quantity: 1, percent: 0 }, ...useful]
    : [1, 2, 3].map((q) => ({ quantity: q, percent: 0 }))
  // «Популярний» is set by the tile's place among all tiles (1 шт. is the first)
  const popularQty = [{ quantity: 1 }, ...tiers][popular - 1]?.quantity
  const chosen = tiles.reduce((c, t, i) => (quantity >= t.quantity ? i : c), 0)

  const best = Math.max(
    ...tiles.map((t) =>
      price > 0
        ? Math.round((1 - tileEach({ price, promoted, group, tiers }, t) / price) * 100)
        : 0,
    ),
  )

  return (
    <fieldset className="flex flex-col" data-floating-avoid>
      <legend
        className={cn(
          'mb-2 flex w-full items-baseline justify-between gap-3 text-sm font-semibold text-heading',
          bare && 'sr-only',
        )}
      >
        Більше — вигідніше
        {best > 0 && (
          <span className="text-xs font-medium text-muted-foreground">економія до {best}%</span>
        )}
      </legend>
      <div
        className={cn(
          'grid gap-2',
          tiles.length === 2
            ? 'grid-cols-2'
            : tiles.length === 3
              ? 'grid-cols-3'
              : 'grid-cols-2 sm:grid-cols-4',
        )}
      >
        {tiles.map((t, i) => {
          const off = t.quantity > max
          const each = tileEach({ price, promoted, group, tiers }, t)
          const saved = price > 0 ? Math.round((1 - each / price) * 100) : 0
          return (
            <label
              className={cn(TILE, chosen === i && TILE_ON, off && 'cursor-not-allowed opacity-50')}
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
                    className="rounded-full bg-primary/10 px-1 text-[10px] leading-4.5 font-semibold text-(--brand-ink) tabular-nums lg:px-1.5 lg:text-[11px]"
                    title={t.percent || group ? `Економія ${saved}%` : `Акція −${saved}%`}
                  >
                    −{saved}%
                  </span>
                )}
              </span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {/* Whole hryvnias: «1 877,20 ₴ / шт.» didn't fit a phone tile; the cart counts the exact sum */}
                <span className="whitespace-nowrap">
                  {formatUAH(Math.round((useful.length ? each : each * t.quantity) / 100) * 100)}
                </span>
                {t.quantity > 1 && useful.length > 0 && (
                  <span className="whitespace-nowrap"> / шт.</span>
                )}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

function Course({
  useful,
  tiers,
  popular,
  price,
  quantity,
  max,
  onChange,
  promoted,
  group,
  bare,
  packDays,
}: Omit<Props, 'packDays'> & { useful: Tier[]; packDays: number }) {
  const options = useful.length
    ? [{ quantity: 1, percent: 0 }, ...useful]
    : [1, 2, 3].map((q) => ({ quantity: q, percent: 0 }))
  const each = options.map((t) => tileEach({ price, promoted, group, tiers }, t))
  const chosen = options.reduce((c, t, i) => (quantity >= t.quantity ? i : c), 0)
  const best = bestTile(each)
  const popularQty = [{ quantity: 1 }, ...tiers][popular - 1]?.quantity
  const saved = (i: number) => (price > 0 ? Math.round((1 - each[i] / price) * 100) : 0)
  const top = Math.max(0, ...options.map((_, i) => saved(i)))
  return (
    <fieldset className="flex flex-col" data-floating-avoid>
      <legend
        className={cn(
          'mb-2 flex w-full items-baseline justify-between gap-3 text-sm font-semibold text-heading',
          bare && 'sr-only',
        )}
      >
        Курс прийому
        {top > 0 && (
          <span className="text-xs font-medium text-muted-foreground">економія до {top}%</span>
        )}
      </legend>
      <div className="flex flex-col gap-2 pt-1">
        {options.map((t, i) => {
          const off = saved(i)
          return (
            <CourseRow
              badge={i === best ? 'Найвигідніше' : t.quantity === popularQty ? 'Хіт' : null}
              checked={chosen === i}
              chip={off > 0 ? `−${off}%` : null}
              disabled={t.quantity > max}
              full={off > 0 ? price * t.quantity : null}
              key={t.quantity}
              name="course"
              onSelect={() => onChange(t.quantity)}
              sub={
                <>
                  <span className="whitespace-nowrap">{t.quantity} уп.</span> ·{' '}
                  <span className="whitespace-nowrap">{perDayText(each[i] / packDays)} / день</span>
                </>
              }
              sum={each[i] * t.quantity}
              title={`Курс ${courseDays(packDays * t.quantity)}`}
            />
          )
        })}
      </div>
    </fieldset>
  )
}
