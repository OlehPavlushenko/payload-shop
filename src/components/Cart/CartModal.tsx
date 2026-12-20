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
// Empty: «Повернути» for the line just removed (./RemovedLine), a bag, «Ваш кошик порожній», «Продовжити покупки» (and the upsell). Exports CartLine, FreeShipping, GiftLine
// and CartHints (the lines' data and discount rows are in ./lines). The lines are drawn by
// ./CartSets (CartItems): «Збери свій набір» sets as cards of their own, then the other lines, then gifts.
// Opens from the header button or CART_OPEN_EVENT (after «У кошик»); on /checkout its button is «Продовжити
// оформлення» (closes it). While open, «Додано до кошика» stays away (setDrawerOpen). Uses the ecommerce plugin's useCart,
// ui/sheet, next/image, formatUAH, lib/sale, the shop's free-delivery threshold (useFreeShipping), ./lines and CartUpsell.
// What the drawer knows (open state, lines, the engine's prices, savings) is ./useCartDrawer; this file is its look —
// a client's theme may replace it (src/themes/slots.json «CartDrawer»).
'use client'

import type { Product, Variant } from '@/payload-types'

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
import { discountPercent } from '@/lib/sale'
import { useFreeShipping } from '@/providers/ShopSettings'
import { Check, Gift, ShoppingBag, Sparkles, Truck } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { closeOnLink } from '@/utilities/closeOnLink'
import { tieNumbers } from '@/utilities/tieNumbers'
import { cn } from '@/utilities/cn'
import React, { useEffect, useRef, useState } from 'react'

import type { CartItem } from './index'
import { LINE_ADDED_EVENT, wasJustAdded } from './cartDrawer'
import { type Goal, GoalsBar } from './GoalsBar'
import { CartItems } from './CartSets'
import { CartUpsell } from './CartUpsell'
import { CartGoals, OrderTotals } from './OrderTotals'
import { DeleteItemButton } from './DeleteItemButton'
import { RemovedRow, useRemovedLines } from './RemovedLine'
import { EditItemQuantityButton } from './EditItemQuantityButton'
import { CartSubLine } from '@/components/subscription/CartSubLine'
import { OpenCartButton } from './OpenCart'
import type { CartPrice } from '@/lib/discounts/cartPricing'
import { DeliveryEstimate } from '@/components/product/DeliveryEstimate'
import { lineImage, lineOptions } from './lines'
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
          ;(e.currentTarget as HTMLElement | null)?.focus()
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

/** «Ще 120 ₴ — і шейкер у подарунок»: the one hint nearest to come true (the engine sorts them; docs/DISCOUNTS.md
 * §5.2), a plain line in the goals box (./OrderTotals CartGoals) under the free-shipping progress. */
export function CartHints({ hints }: { hints: string[] }) {
  if (!hints.length) return null
  return (
    <ul aria-live="polite" className="flex flex-col gap-1.5">
      {hints.slice(0, 1).map((h) => (
        <li className="flex items-start gap-2 text-sm text-foreground" key={h}>
          <Sparkles
            aria-hidden
            className="mt-0.5 size-4 shrink-0 text-primary"
            strokeWidth={1.75}
          />
          {/* «Ще 1 311 ₴ до подарунка: Шейкер Biotech Wave» — the sum stays with «до», the name whole on its own
              (the engine's «Ще 1 311 ₴ — і Шейкер … у подарунок» broke after «і» in the narrow drawer) */}
          <span className="text-pretty">{hintText(h)}</span>
        </li>
      ))}
    </ul>
  )
}

function hintText(h: string): React.ReactNode {
  const m = h.match(/^Ще (.+?) — і (.+?) у подарунок\.?$/)
  if (!m) return tieNumbers(h)
  return (
    <>
      Ще {tieNumbers(m[1])}
      {' '}до подарунка:{' '}
      <strong className="font-semibold whitespace-nowrap text-heading">{m[2]}</strong>
    </>
  )
}

/**
 * A gift line from a «Подарунок» discount: photo, title, options, «1 ₴ — символічно», 1 ₴ with the price crossed out.
 * The gift arrives with the engine's answer, after the other lines, so its photo starts loading later: until it is
 * there (or when the gift has no photo, or it fails) a gift icon sits on the tile instead of an empty square. The photo
 * loads eagerly (lazy loading waited for the drawer's slide-in and left the tile blank on phones).
 */
export function GiftLine({ gift }: { gift: CartPrice['gifts'][number] }) {
  const href = gift.slug
    ? `/products/${gift.slug}${gift.variant ? `?variant=${gift.variant}` : ''}`
    : undefined
  const [broken, setBroken] = useState(false)
  return (
    <li className="flex items-center gap-3 border-b border-border pt-2 pb-3 last:border-b-0">
      <div className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary text-primary">
        <Gift aria-hidden className="size-5" strokeWidth={1.5} />
        {gift.image && !broken && (
          <Image
            alt=""
            className="object-cover"
            fill
            loading="eager"
            onError={() => setBroken(true)}
            sizes="48px"
            src={gift.image}
          />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        {href ? (
          <Link
            className="line-clamp-1 text-sm leading-snug font-medium text-heading hover:text-primary"
            href={href}
          >
            {gift.title}
          </Link>
        ) : (
          <p className="line-clamp-1 text-sm leading-snug font-medium text-heading">{gift.title}</p>
        )}
        {/* The variant and why 1 ₴, not 0 ₴ (a fiscal register doesn't take a 0 ₴ line) in one quiet line */}
        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
          {/* «500 мл»: a number stays with its unit */}
          {(gift.options || 'у подарунок').replace(/(\d) (?=\S)/g, '$1\u00a0')}
          <span className="whitespace-nowrap">{'\u00a0· '}1 ₴ для чека</span>
        </p>
      </div>
      <span className="flex shrink-0 flex-col items-end leading-tight tabular-nums">
        <span className="text-sm font-semibold text-sale">{formatUAH(gift.total)}</span>
        <s className="text-xs text-muted-foreground">
          <span className="sr-only">Звичайна ціна </span>
          {formatUAH(gift.price)}
        </s>
      </span>
    </li>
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

export type LineProps = {
  item: CartItem
  product: Product
  variant: Variant | null
  price: number
  old: number | null
  /** This line as the engine priced it: its own discounts and the line after them. */
  priced?: CartPrice['lines'][number]
  /** Units of this line shown in a set card (./CartSets): the line shows only the rest. */
  inSets?: number
}

export function CartLine({ item, product, variant, price, old, priced, inSets = 0 }: LineProps) {
  const flashRef = useRef<HTMLSpanElement>(null)
  // «Додано» over the photo for a few seconds (remark №3: among the gift and the recommendations the new line was hard
  // to find); over the photo, so nothing moves
  const [fresh, setFresh] = useState(false)
  // The product just added with «У кошик»: the line lights up softly once and scrolls into view
  // (on mount for a new line; LINE_ADDED_EVENT for a line already shown or added from the drawer's recommendations)
  useEffect(() => {
    let off = 0
    const flash = () => {
      const el = flashRef.current
      if (!el || !wasJustAdded(product.id, variant?.id)) return
      setFresh(true)
      window.clearTimeout(off)
      off = window.setTimeout(() => setFresh(false), 4000)
      // After the drawer is painted: scrolling now would make the browser lay the page out once more before the
      // first frame (the tap felt slower)
      requestAnimationFrame(() =>
        setTimeout(() => el.parentElement?.scrollIntoView({ block: 'nearest' })),
      )
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      el.animate(
        [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }],
        {
          delay: 250,
          duration: 2200,
          easing: 'ease-out',
        },
      )
    }
    flash()
    window.addEventListener(LINE_ADDED_EVENT, flash)
    return () => {
      window.removeEventListener(LINE_ADDED_EVENT, flash)
      window.clearTimeout(off)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const image = lineImage(product, variant)
  const options = lineOptions(variant)
  const href = `/products/${product.slug}${variant ? `?variant=${variant.id}` : ''}`
  const percent = discountPercent(price, old)
  // The units outside the sets; the set's share of the line («bundle») is shown on its card
  const quantity = item.quantity - inSets
  const all = priced?.discounts ?? []
  const discounts = inSets ? all.filter((d) => d.id !== 'bundle') : all
  const setPart =
    inSets * price - all.filter((d) => d.id === 'bundle').reduce((s, d) => s + d.amount, 0)
  // After the line's own discounts; crossed out: the old price, or the price when only a discount lowers it
  const lineTotal = priced ? priced.total - (inSets ? setPart : 0) : price * quantity
  const crossed = old ? old * quantity : discounts.length ? price * quantity : null

  return (
    <li className="relative flex gap-4 border-b border-border py-4 last:border-b-0">
      <span
        aria-hidden
        className="pointer-events-none absolute -inset-x-2 inset-y-1.5 rounded-xl bg-primary/10 opacity-0"
        ref={flashRef}
      />
      <div className="relative shrink-0">
        <Link
          aria-hidden
          className="relative block size-20 overflow-hidden rounded-[10px] bg-secondary"
          href={href}
          tabIndex={-1}
        >
          {image?.url && (
            <Image alt="" className="object-cover" fill sizes="80px" src={image.url} />
          )}
          <span
            aria-hidden={!fresh}
            className={cn(
              'absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 rounded-md bg-primary py-0.5 text-[11px] font-semibold text-primary-foreground transition-opacity duration-500',
              fresh ? 'opacity-100' : 'opacity-0',
            )}
          >
            <Check aria-hidden className="size-3" strokeWidth={3} />
            Додано
          </span>
        </Link>
        {percent > 0 && (
          <span className="absolute top-1.5 left-1.5 rounded-full bg-primary px-1.5 py-0.5 text-[11px] leading-none font-bold text-primary-foreground">
            −{percent}%
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <Link
              className="line-clamp-3 text-[15px] leading-snug font-medium text-balance text-heading hover:text-primary"
              href={href}
            >
              {/* «Омега 3-6-9» doesn't break at its hyphens */}
              {product.title.replace(/(\d)-(?=\d)/g, '$1‑')}
            </Link>
            {options && <p className="mt-0.5 text-xs text-muted-foreground">{options}</p>}
            {discounts
              .filter((d) => d.id !== 'subscription')
              .map((d) => (
                <p className="mt-0.5 text-xs text-muted-foreground" key={d.id}>
                  {d.title}
                </p>
              ))}
            <CartSubLine product={product} quantity={quantity} variant={variant} />
          </div>
          <DeleteItemButton
            className="-mt-1 -mr-2"
            count={inSets ? quantity : undefined}
            item={item}
          />
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          <div
            aria-label={`Кількість: ${quantity}`}
            className="flex h-9 items-center rounded-[10px] border border-border bg-card"
            role="group"
          >
            <EditItemQuantityButton item={item} type="minus" />
            <span className="w-7 text-center text-sm text-heading tabular-nums">{quantity}</span>
            <EditItemQuantityButton item={item} type="plus" />
          </div>
          <span className="flex flex-col items-end leading-tight tabular-nums">
            <span
              className={
                crossed
                  ? 'text-[15px] font-semibold text-sale'
                  : 'text-[15px] font-semibold text-heading'
              }
            >
              {formatUAH(lineTotal)}
            </span>
            {crossed && (
              <s className="text-xs text-muted-foreground">
                <span className="sr-only">Звичайна ціна </span>
                {formatUAH(crossed)}
              </s>
            )}
          </span>
        </div>
      </div>
    </li>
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
