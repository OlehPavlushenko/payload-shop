// Cart drawer in the theme's «floating» style (sections/cart-drawer.liquid + cart-drawer/floating.scss): a
// rounded panel standing off the screen edges. Header: «Кошик (N)» and one quiet goals box (./OrderTotals CartGoals:
// the free-shipping progress and the nearest hint «Ще 120 ₴ — і шейкер у подарунок»). Body (scrolls): the order in a white card (remark №3) — lines (photo
// with «−N%» on sale, title, options, remove, quantity stepper, line price with the old price crossed out) and the
// recommendations «Додати до замовлення?» under the card. Footer on the tinted surface: no promo code field here (the drawer
// stays short and doesn't send buyers hunting for codes; the code is entered at checkout), the totals (./OrderTotals: one «Знижки −N ₴» line that opens the list, «Разом», a small
// «Ви економите N ₴» in the sale red — sale prices + all discounts), «Оформити замовлення» (the red order button, checkout/orderCta), then «Отримаєте у суботу…»
// (DeliveryEstimate) and «Продовжити покупки» in one row. Red is for discounted prices only.
// The discounts come from the engine (useCartPricing → POST /next/cart/price, the same as the order): each line
// shows its own discounts («2+1 на зубні пасти −209 ₴», muted) and its price after them, a gift is a line of its
// own (GiftLine: a small row, 1 ₴, under «Подарунок до замовлення» — not counted in «Кошик (N)»); the line just added with
// «У кошик» lights up once and shows «Додано» over its photo for 4 s (wasJustAdded); until the first answer the sets and «Більше — вигідніше» are counted here (lib/bundles,
// lib/quantityBreaks).
// Recommendations are one list in one place, «Додати до замовлення?» under the order card (CartUpsell): small rows on
// desktop, a carousel on phones and tablets (the side panel beside the drawer was removed 2026-12-11).
// Empty: «Повернути» for the line just removed (./RemovedLine), a bag, «Ваш кошик порожній», «Продовжити покупки» (and the upsell). Exports FreeShipping (the lines' data and
// discount rows are in ./lines). The lines are drawn by
// ./CartSets (CartItems): «Збери свій набір» sets as cards of their own, then the other lines, then gifts.
// Opens from the header button or CART_OPEN_EVENT (after «У кошик»); on /checkout its button is «Продовжити
// оформлення» (closes it). While open, «Додано до кошика» stays away (setDrawerOpen). Uses the ecommerce plugin's useCart,
// ui/sheet, next/image, formatUAH, lib/sale, the shop's free-delivery threshold (useFreeShipping), ./lines and CartUpsell.
// What the drawer knows (open state, lines, the engine's prices, savings) is ./useCartDrawer; this file is its look —
// a client's theme may replace it (src/themes/slots.json «CartDrawer»). One line, the gift line and the hint are
// ./CartLine.
'use client'

import { orderCta } from '@/components/checkout/orderCta'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { formatUAH } from '@/lib/currency'
import { useFreeShipping } from '@/providers/ShopSettings'
import { ShoppingBag, Truck } from 'lucide-react'
import Link from 'next/link'
import { closeOnLink } from '@/utilities/closeOnLink'
import React from 'react'

import { type Goal, GoalsBar } from './GoalsBar'
import { CartItems } from './CartSets'
import { CartUpsell } from './CartUpsell'
import { CartGoals, OrderTotals } from './OrderTotals'
import { RemovedRow, useRemovedLines } from './RemovedLine'
import { OpenCartButton } from './OpenCart'
import { DeliveryEstimate } from '@/components/product/DeliveryEstimate'
import { useCartDrawer } from './useCartDrawer'

export function CartModal() {
  const {
    isOpen,
    setIsOpen,
    onCheckout,
    items,
    lines,
    productIDs,
    totalQuantity,
    bundleGroups,
    bundlePartial,
    p,
    total,
    allSavings,
    rows,
  } = useCartDrawer()
  // Recommendations leave out what is in the cart and what the cart already gives as a gift
  const recIDs = p?.gifts.length ? [...productIDs, ...p.gifts.map((g) => g.product)] : productIDs

  return (
    <Sheet onOpenChange={setIsOpen} open={isOpen}>
      <SheetTrigger asChild>
        <OpenCartButton quantity={totalQuantity || undefined} />
      </SheetTrigger>

      <SheetContent
        // A link inside (a product, «Оформити») closes the drawer — also one to the page already open
        onClickCapture={closeOnLink(() => setIsOpen(false))}
        // Focus the panel itself, not its first button (a ring on «×» of a line looked like a selection)
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement | null)?.focus({ preventScroll: true })
        }}
        className="top-2 right-2 bottom-2 h-auto outline-none focus-visible:outline-none w-[calc(100%-1rem)] gap-0 overflow-visible rounded-2xl border-0 bg-transparent shadow-none sm:top-4 sm:right-4 sm:bottom-4 sm:max-w-[420px] [&>button:last-child]:top-5 [&>button:last-child]:right-5 [&>button:last-child]:flex [&>button:last-child]:size-9 [&>button:last-child]:items-center [&>button:last-child]:justify-center [&>button:last-child]:rounded-full [&>button:last-child]:opacity-100 [&>button:last-child]:hover:bg-muted [&>button:last-child>svg]:size-5"
      >
        {/* The drawer's own panel (the content box is transparent so the side panel can stand outside it) */}
        <div className="relative flex h-full min-h-0 flex-col overflow-hidden rounded-2xl bg-background shadow-lg">
          <SheetHeader className="gap-3 px-5 pt-5 pb-4">
            <SheetTitle className="flex h-9 items-center gap-2 pr-10 font-heading text-2xl font-bold text-heading">
              Кошик
              {totalQuantity > 0 && (
                <span className="text-base font-medium text-muted-foreground tabular-nums">
                  ({totalQuantity})
                </span>
              )}
            </SheetTitle>
            <SheetDescription className="sr-only">
              Товари в кошику: кількість, ціна і перехід до оформлення замовлення.
            </SheetDescription>
            {items.length > 0 && (
              <CartGoals
                className="rounded-xl bg-muted px-3.5 py-3"
                freeByCode={!!p?.freeShipping}
                goals={p?.goals}
                hints={p?.hints ?? []}
                setHints={p?.setHints}
                subtotal={total}
                threshold={p ? p.freeShippingFrom : undefined}
              />
            )}
          </SheetHeader>

          <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-5">
            {!items.length ? (
              <>
                {/* The last line just removed: «Повернути» above the empty state */}
                <EmptyUndo />
                <div className="my-auto flex flex-col items-center gap-4 py-12 text-center">
                  <ShoppingBag className="size-12 text-muted-foreground" strokeWidth={1.25} />
                  <p className="font-heading text-xl font-bold text-heading">Ваш кошик порожній</p>
                  <Button asChild className="px-8" size="lg">
                    <Link href="/shop">Продовжити покупки</Link>
                  </Button>
                </div>
              </>
            ) : (
              <CartItems
                cards={{
                  label: 'Товари в кошику',
                  className: 'rounded-[14px] border border-border bg-card px-3.5',
                }}
                groups={bundleGroups}
                lines={lines}
                partial={bundlePartial}
                priced={p}
              />
            )}
            <CartUpsell inCartIDs={recIDs} open={isOpen} />
          </div>

          {items.length > 0 && (
            <div className="relative border-t border-border bg-muted px-5 pt-3 pb-4 shadow-[0_-14px_20px_-16px_rgb(20_40_20/0.35)]">
              {/* The soft shadow on top: what scrolls under the footer (the carousel's cards) is cut on purpose */}
              <OrderTotals className="mb-3" discounts={rows} savings={allSavings} total={total} />
              {onCheckout ? (
                <Button
                  className={orderCta}
                  onClick={() => setIsOpen(false)}
                  size="lg"
                  type="button"
                >
                  Продовжити оформлення
                </Button>
              ) : (
                <Button asChild className={orderCta} size="lg">
                  <Link href="/checkout">Оформити замовлення</Link>
                </Button>
              )}
              <div className="mt-3 flex min-h-5 flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm">
                <DeliveryEstimate className="min-w-0 text-xs" compact />
                <SheetClose asChild>
                  <button
                    className="ml-auto shrink-0 rounded-sm text-heading underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50"
                    type="button"
                  >
                    Продовжити покупки
                  </button>
                </SheetClose>
              </div>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

/** The engine's last goals (one shop, same for every cart; reached flags are recounted from the subtotal) */
let lastGoals: Goal[] | undefined = (() => {
  // Kept in the browser, so a reloaded checkout or the first «Додано в кошик» of a later visit starts with the same bar
  try {
    return typeof window === 'undefined'
      ? undefined
      : JSON.parse(localStorage.getItem('bh-goals') || 'null') || undefined
  } catch {
    return undefined
  }
})()

/** Keeps the goals the engine sent (also in the browser); while they load (undefined) gives the last ones back */
function rememberGoals(goals: Goal[] | undefined): Goal[] | undefined {
  if (!goals) return lastGoals
  if (JSON.stringify(goals) !== JSON.stringify(lastGoals)) {
    lastGoals = goals
    try {
      localStorage.setItem('bh-goals', JSON.stringify(goals))
    } catch {}
  }
  return goals
}

export function FreeShipping({
  subtotal,
  freeByCode = false,
  threshold: own,
  goals,
}: {
  subtotal: number
  freeByCode?: boolean
  /** The engine's lowest reachable threshold (a free-shipping discount may be lower than the shop's). */
  threshold?: number
  /** Whole-cart gift / discount goals from the engine: then one bar with markers (./GoalsBar) */
  goals?: Goal[]
}) {
  const shop = useFreeShipping()
  const threshold = own && own > 0 ? own : shop
  // While prices load (goals undefined: the drawer closing, the first checkout render) keep the last goals the
  // engine sent, so the bar doesn't swap to the plain delivery bar and back (a different height).
  goals = rememberGoals(goals)
  if (goals?.length)
    return (
      <GoalsBar
        freeByCode={freeByCode}
        goals={goals}
        subtotal={subtotal}
        threshold={threshold || 0}
      />
    )
  // No free delivery in the shop (0) and no free-shipping code: no bar
  if (!threshold && !freeByCode) return null
  // A free-shipping code (SPINSHIP) fills the bar like reaching the threshold.
  // Whole hryvnias, rounded up («ще 1 430 ₴», not «1 429,81 ₴»)
  const left = freeByCode ? 0 : Math.ceil(Math.max(0, threshold - subtotal) / 100) * 100
  const progress = freeByCode ? 100 : Math.min(100, (subtotal / threshold) * 100)

  return (
    <div>
      <p
        aria-live="polite"
        className="mb-2 flex min-h-5 items-start gap-2 text-sm leading-5 text-foreground"
      >
        <Truck className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.75} />
        {left > 0 ? (
          <span className="text-balance">
            Ще <b className="font-semibold text-heading tabular-nums">{formatUAH(left)}</b>{' '}
            {/* «до безкоштовної доставки» moves down whole: never «Ще 2 311 ₴ до / безкоштовної доставки» */}
            <span className="whitespace-nowrap">до безкоштовної доставки</span>
          </span>
        ) : (
          <span>
            У вас <b className="font-semibold text-primary">безкоштовна доставка</b>!
          </span>
        )}
      </p>
      <div
        aria-label="До безкоштовної доставки"
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={Math.round(progress)}
        className="h-1.5 overflow-hidden rounded-full bg-foreground/10"
        role="progressbar"
      >
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-500"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  )
}

/** The empty cart's «Повернути» rows (the lines removed in the last seconds). */
function EmptyUndo() {
  const { removed } = useRemovedLines()
  if (!removed.length) return null
  return (
    <ul className="pt-2">
      {removed.map((r) => (
        <RemovedRow key={r.key} row={r} />
      ))}
    </ul>
  )
}
