// The calm money block shared by the cart drawer and the checkout summary:
// - CartGoals: one quiet box for what's still to reach — the free-delivery progress and the nearest discount hint
//   («Ще 45 ₴ — і шейкер у подарунок»), as plain lines (no coloured plates of their own);
// - CodesRow: «Маю промокод» and «Маю сертифікат» side by side as small links; an opened field or an applied chip
//   takes the whole width;
// - OrderTotals: «Товари», one «Знижки −N ₴» line that opens the list (set, −10% на Green Max, gift, promo code…),
//   payments (bonuses, gift card), «Доставка», a rule (only under such lines), «Разом» large, a small «Ви економите N ₴» before the sum on the same line.
//   Red is kept for discounted prices only; the amounts here are plain. The details open below the line (on a click).
// Uses FreeShipping and CartHints from ./CartModal, the shop's free-delivery threshold (useFreeShipping), formatUAH,
// lucide-react.
'use client'

import { ChevronDown, Truck } from 'lucide-react'
import React, { useId, useState } from 'react'

import { formatUAH } from '@/lib/currency'
import { useFreeShipping } from '@/providers/ShopSettings'
import { cn } from '@/utilities/cn'

import { CartHints } from './CartLine'
import { FreeShipping } from './CartModal'
import type { Goal } from './GoalsBar'

export function CartGoals({
  subtotal,
  freeByCode,
  threshold,
  hints: allHints,
  setHints = [],
  goals,
  className,
  courier,
}: {
  subtotal: number
  freeByCode: boolean
  threshold?: number
  hints: string[]
  /** What is missing to the next discount for each kind of goods (CartPrice.setHints) */
  setHints?: string[]
  /** Whole-cart goals (engine): drawn on the bar, so their «Ще N ₴ — і …» hints are not repeated as lines */
  goals?: Goal[]
  className?: string
  /** Courier delivery chosen at checkout: free shipping doesn't cover it, so the bar gives way to a note (a string:
   * its known price, e.g. «≈ 155 ₴, оплата кур’єру») */
  courier?: boolean | string
}) {
  const shop = useFreeShipping()
  const hints = goals?.length ? allHints.filter((h) => !/^Ще .+ — і /.test(h)) : allHints
  const hasBar = !!goals?.length || freeByCode || !!(threshold && threshold > 0) || !!shop
  if (!hasBar && !hints.length && !setHints.length) return null
  return (
    <div className={cn('flex flex-col gap-2.5', className)}>
      {hasBar &&
        (courier ? (
          <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
            <Truck aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.75} />
            <span>
              {courier === true
                ? 'Кур’єрська доставка — за тарифами перевізника. '
                : `Кур’єр — ${courier}. `}
              Безкоштовна доставка діє у відділення й поштомат.
            </span>
          </p>
        ) : (
          <FreeShipping
            freeByCode={freeByCode}
            goals={goals}
            subtotal={subtotal}
            threshold={threshold}
          />
        ))}
      <CartHints hints={hints} sets={setHints} />
    </div>
  )
}

/** Promo code and gift card links in one row; whichever opens (or is applied) takes the full width. */
export function CodesRow({
  children,
  className,
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-start gap-x-5 [&>div]:basis-full [&>form]:basis-full',
        className,
      )}
    >
      {children}
    </div>
  )
}

export type TotalsRow = { id: string; label: string; amount: number }

export function OrderTotals({
  goods,
  discounts,
  payments = [],
  delivery,
  totalLabel = 'Разом',
  total,
  savings,
  after,
  className,
}: {
  /** «Товари»: the goods at their current prices (omit to skip the line). */
  goods?: number
  /** Every discount of the order (sets, automatic ones, gifts, the promo code). */
  discounts: TotalsRow[]
  /** What's paid otherwise: bonuses, a gift card. */
  payments?: TotalsRow[]
  delivery?: React.ReactNode
  totalLabel?: string
  total: number
  /** Everything the buyer saves (sale prices + discounts). */
  savings: number
  /** A line under the savings (the bonuses note). */
  after?: React.ReactNode
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const listId = useId()
  const off = discounts.reduce((s, r) => s + r.amount, 0)
  // The rule over «Разом» separates it from the lines above; with none (a plain cart) it would be an empty strip
  const above = goods !== undefined || off > 0 || payments.length > 0 || !!delivery

  return (
    <div className={cn('flex flex-col gap-2 text-sm', className)}>
      <dl className="flex flex-col gap-2">
        {goods !== undefined && <Line label="Товари">{formatUAH(goods)}</Line>}
        {off > 0 && (
          <>
            <div className="flex items-baseline justify-between gap-4">
              <dt>
                <button
                  aria-controls={listId}
                  aria-expanded={open}
                  className="inline-flex items-center gap-1 text-muted-foreground underline-offset-4 hover:text-heading hover:underline"
                  onClick={() => setOpen(!open)}
                  type="button"
                >
                  Знижки
                  {discounts.length > 1 && (
                    <span className="tabular-nums"> ({discounts.length})</span>
                  )}
                  <ChevronDown
                    aria-hidden
                    className={cn('size-3.5 transition-transform', open && 'rotate-180')}
                  />
                </button>
              </dt>
              <dd className="text-right font-medium text-heading tabular-nums">
                −{formatUAH(off)}
              </dd>
            </div>
            {open && (
              <div
                className="-mt-0.5 flex flex-col gap-1 border-l-2 border-border pl-3 text-xs"
                id={listId}
              >
                {discounts.map((r) => (
                  <div className="flex items-baseline justify-between gap-4" key={r.id}>
                    <dt className="text-muted-foreground">{r.label}</dt>
                    <dd className="shrink-0 text-right text-foreground tabular-nums">
                      −{formatUAH(r.amount)}
                    </dd>
                  </div>
                ))}
                {/* «Ви економите» = these discounts + the sale prices: the rest is named so the two sums agree */}
                {savings > off && (
                  <div className="mt-0.5 flex items-baseline justify-between gap-4 border-t border-dashed border-border pt-1.5 text-[11px] text-muted-foreground italic">
                    <dt>Плюс акційні ціни (уже в «Товари»)</dt>
                    <dd className="shrink-0 text-right tabular-nums">
                      −{formatUAH(savings - off)}
                    </dd>
                  </div>
                )}
              </div>
            )}
          </>
        )}
        {payments.map((r) => (
          <Line key={r.id} label={r.label}>
            −{formatUAH(r.amount)}
          </Line>
        ))}
        {delivery && <Line label="Доставка">{delivery}</Line>}
        {/* «Разом», then the savings in small type right before the sum, on one line: the row's height is the same
          with or without savings, so nothing moves and no empty line hangs under the sum */}
        <div
          className={cn(
            'flex items-baseline justify-between gap-4',
            above && 'mt-1 border-t border-border pt-3',
          )}
        >
          <dt className="font-semibold text-heading">{totalLabel}</dt>
          <dd className="flex items-baseline gap-2 text-right sm:gap-3">
            {savings > 0 && (
              <span className="text-xs font-semibold whitespace-nowrap text-sale tabular-nums">
                Ви економите {formatUAH(savings)}
              </span>
            )}
            {/* A notch smaller on narrow phones when the savings stand beside it (at 360 px they pushed it past the edge) */}
            <span
              className={cn(
                'font-bold text-heading tabular-nums',
                savings > 0 ? 'text-xl min-[400px]:text-2xl' : 'text-2xl',
              )}
            >
              {formatUAH(total)}
            </span>
          </dd>
        </div>
      </dl>
      {after}
    </div>
  )
}

function Line({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right text-heading tabular-nums">{children}</dd>
    </div>
  )
}
