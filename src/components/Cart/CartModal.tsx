// Cart drawer in the theme's «floating» style (sections/cart-drawer.liquid + cart-drawer/floating.scss): a
// rounded panel standing off the screen edges. Header: «Кошик (N)» and one quiet goals box (./OrderTotals CartGoals:
// the free-shipping progress and the nearest hint «Ще 120 ₴ — і шейкер у подарунок»). Body (scrolls): lines (photo
// with «−N%» on sale, title, options, remove, quantity stepper, line price with the old price crossed out) and the
// upsell slider «Вам також сподобається». Footer on the tinted surface, in zones: the promo code link
// (components/Discount), the totals (./OrderTotals: one «Знижки −N ₴» line that opens the list, «Разом», a small
// «Ви економите N ₴» — sale prices + all discounts), «Оформити замовлення», then «Отримаєте у суботу…»
// (DeliveryEstimate) and «Продовжити покупки» in one row. Red is for discounted prices only.
// The discounts come from the engine (useCartPricing → POST /next/cart/price, the same as the order): each line
// shows its own discounts («2+1 на зубні пасти −209 ₴», muted) and its price after them, a gift is a line of its
// own (GiftLine, 1 ₴, under «Подарунок до замовлення» — not counted in «Кошик (N)»); the line just added with «У кошик»
// lights up once (wasJustAdded); until the first answer the sets and «Більше — вигідніше» are counted here (lib/bundles,
// lib/quantityBreaks).
// On desktop a «Рекомендуємо» panel stands to the left of the drawer (CartRecommend).
// Empty: a bag, «Ваш кошик порожній», «Продовжити покупки» (and the upsell). Exports useCartLines, CartLine and
// FreeShipping, GiftLine, CartHints and discountRowsOf for the checkout page's order summary. The lines are drawn by
// ./CartSets (CartItems): «Збери свій набір» sets as cards of their own, then the other lines, then gifts.
// Opens from the header button or CART_OPEN_EVENT (after «У кошик»); on /checkout its button is «Продовжити
// оформлення» (closes it). While open, «Додано до кошика» stays away (setDrawerOpen). Uses the ecommerce plugin's useCart,
// ui/sheet, next/image, formatUAH, lib/sale, the shop's free-delivery threshold (useFreeShipping), useCompareAtPrices and CartUpsell.
'use client'

import type { Cart, Media, Product, Variant } from '@/payload-types'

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
import { discountPercent, saleCompareAt } from '@/lib/sale'
import { tiersFor, volumeDiscount } from '@/lib/quantityBreaks'
import { useFreeShipping, useShopVolume } from '@/providers/ShopSettings'
import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Gift, ShoppingBag, Sparkles, Truck } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useEffect, useMemo, useRef, useState } from 'react'

import type { CartItem } from './index'
import { CART_CLOSE_EVENT, CART_OPEN_EVENT, setDrawerOpen, wasJustAdded } from './cartDrawer'
import { CartRecommend } from './CartRecommend'
import { CartItems } from './CartSets'
import { CartUpsell } from './CartUpsell'
import { CartGoals, OrderTotals } from './OrderTotals'
import { DeleteItemButton } from './DeleteItemButton'
import { EditItemQuantityButton } from './EditItemQuantityButton'
import { OpenCartButton } from './OpenCart'
import { useCompareAtPrices } from './useCartExtras'
import { useBundleDiscount } from '@/components/bundles/useBundles'
import { PromoCodeField } from '@/components/Discount/PromoCodeField'
import { useCartPricing } from '@/components/Discount/useCartPricing'
import type { CartPrice } from '@/lib/discounts/cartPricing'
import { DeliveryEstimate } from '@/components/product/DeliveryEstimate'

const idOf = (v: unknown) =>
  v && typeof v === 'object' ? (v as { id: number }).id : typeof v === 'number' ? v : undefined

export function CartModal() {
  const cart = useCart().cart as Cart | undefined
  const [isOpen, setIsOpen] = useState(false)
  const pathname = usePathname()

  // Close on navigation (e.g. a product link or «До каталогу»); open on «У кошик».
  useEffect(() => setIsOpen(false), [pathname])
  useEffect(() => setDrawerOpen(isOpen), [isOpen])
  // On the checkout page the drawer only edits the cart: its button goes back to the form
  const onCheckout = pathname.startsWith('/checkout')
  useEffect(() => {
    const open = () => setIsOpen(true)
    const close = () => setIsOpen(false)
    window.addEventListener(CART_OPEN_EVENT, open)
    window.addEventListener(CART_CLOSE_EVENT, close)
    return () => {
      window.removeEventListener(CART_OPEN_EVENT, open)
      window.removeEventListener(CART_CLOSE_EVENT, close)
    }
  }, [])

  const {
    items,
    lines,
    productIDs,
    totalQuantity,
    subtotal,
    savings,
    volume,
    bundle,
    bundleGroups,
    bundlePartial,
    bundleClaims,
  } = useCartLines(cart)
  // The engine's prices (the same as the order); until its first answer, the sets and volume counted here
  const pricing = useCartPricing({ items: pricingItems(lines), bundles: bundleClaims })
  const p = pricing.priced
  const total = p ? p.goods : Math.max(0, subtotal - bundle - volume)
  const allSavings = savings + (p ? p.discountTotal : bundle + volume)
  const rows = discountRowsOf(p, bundleGroups, volume)

  return (
    <Sheet onOpenChange={setIsOpen} open={isOpen}>
      <SheetTrigger asChild>
        <OpenCartButton quantity={totalQuantity || undefined} />
      </SheetTrigger>

      <SheetContent
        // Focus the panel itself, not its first button (a ring on «×» of a line looked like a selection)
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement | null)?.focus()
        }}
        className="top-2 right-2 bottom-2 h-auto w-[calc(100%-1rem)] gap-0 overflow-visible rounded-2xl border-0 bg-transparent shadow-none sm:top-4 sm:right-4 sm:bottom-4 sm:max-w-[420px] [&>button:last-child]:top-5 [&>button:last-child]:right-5 [&>button:last-child]:flex [&>button:last-child]:size-9 [&>button:last-child]:items-center [&>button:last-child]:justify-center [&>button:last-child]:rounded-full [&>button:last-child]:opacity-100 [&>button:last-child]:hover:bg-muted [&>button:last-child>svg]:size-5">
        {/* Beside the drawer on desktop; inside the dialog so it keeps clicks and focus */}
        <CartRecommend inCartIDs={productIDs} open={isOpen} />
        {/* The drawer's own panel (the content box is transparent so the side panel can stand outside it) */}
        <div className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl bg-background shadow-lg">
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
                hints={p?.hints ?? []}
                subtotal={total}
                threshold={p ? p.freeShippingFrom : undefined}
              />
            )}
          </SheetHeader>

          <div className="flex min-h-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-5">
            {!items.length ? (
              <div className="my-auto flex flex-col items-center gap-4 py-12 text-center">
                <ShoppingBag className="size-12 text-muted-foreground" strokeWidth={1.25} />
                <p className="font-heading text-xl font-bold text-heading">Ваш кошик порожній</p>
                <Button asChild className="px-8" size="lg">
                  <Link href="/shop">Продовжити покупки</Link>
                </Button>
              </div>
            ) : (
              <ul aria-label="Товари в кошику" className="border-t border-border">
                <CartItems groups={bundleGroups} lines={lines} partial={bundlePartial} priced={p} />
              </ul>
            )}
            <div className="border-t border-border">
              <CartUpsell inCartIDs={productIDs} />
            </div>
          </div>

          {items.length > 0 && (
            <div className="border-t border-border bg-muted px-5 pt-2 pb-4">
              {/* Codes, then the totals, then the button: three zones with air between them */}
              <PromoCodeField notes={p?.notes} state={pricing} />
              <OrderTotals className="mt-2 mb-3" discounts={rows} savings={allSavings} total={total} />
              {onCheckout ? (
                <Button className="w-full text-base" onClick={() => setIsOpen(false)} size="lg" type="button">
                  Продовжити оформлення
                </Button>
              ) : (
                <Button asChild className="w-full text-base" size="lg">
                  <Link href="/checkout">Оформити замовлення</Link>
                </Button>
              )}
              <div className="mt-3 flex min-h-5 items-center justify-between gap-3 text-sm">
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

/** Lines of the cart with their price and old (compare-at) price; shared by the drawer and the checkout. */
export function useCartLines(cart: Cart | undefined) {
  const items = useMemo(
    () => (cart?.items ?? []).filter((item) => item.product && typeof item.product === 'object'),
    [cart],
  )
  const productIDs = useMemo(
    () => [...new Set(items.map((i) => idOf(i.product)).filter((x): x is number => !!x))].sort(),
    [items],
  )
  const variantIDs = useMemo(
    () => [...new Set(items.map((i) => idOf(i.variant)).filter((x): x is number => !!x))].sort(),
    [items],
  )
  const compareAt = useCompareAtPrices(productIDs, variantIDs)

  const lines = items.map((item) => {
    const product = item.product as Product
    const variant =
      item.variant && typeof item.variant === 'object' ? (item.variant as Variant) : null
    const price = (variant ? variant.priceInUAH : product.priceInUAH) ?? 0
    const old = saleCompareAt(
      price,
      variant ? compareAt[`v${variant.id}`] : compareAt[`p${product.id}`],
    )
    return { item, product, variant, price, old }
  })

  const totalQuantity = items.reduce((sum, item) => sum + (item.quantity || 0), 0)
  const subtotal = cart?.subtotal ?? 0
  const savings = lines.reduce(
    (sum, l) => sum + (l.old ? (l.old - l.price) * (l.item.quantity || 0) : 0),
    0,
  )
  // «Збери свій набір» (lib/bundles): the buyer's sets, as the order will count them
  const sets = useBundleDiscount(
    lines.map((l) => ({ product: l.product.id, price: l.price, quantity: l.item.quantity || 0 })),
  )
  // «Більше — вигідніше» (lib/quantityBreaks) on the units outside the sets, as the order will count it
  const shopVolume = useShopVolume()
  const inSets = new Map(sets.used)
  const volume = volumeDiscount(
    lines.map((l) => {
      const q = l.item.quantity || 0
      const taken = Math.min(q, inSets.get(l.product.id) ?? 0)
      inSets.set(l.product.id, (inSets.get(l.product.id) ?? 0) - taken)
      return {
        product: l.product.id,
        price: l.price,
        quantity: q - taken,
        tiers: tiersFor(l.product, shopVolume).tiers,
      }
    }),
  )
  return {
    items,
    lines,
    productIDs,
    totalQuantity,
    subtotal,
    savings,
    volume,
    bundle: sets.discount,
    bundleGroups: sets.groups,
    bundlePartial: sets.partial,
    bundleClaims: sets.claims,
  }
}

/** The cart lines as the pricing endpoint takes them. */
export function pricingItems(lines: { product: Product; variant: Variant | null; item: CartItem }[]) {
  return lines.map((l) => ({ product: l.product.id, variant: l.variant?.id ?? null, quantity: l.item.quantity || 0 }))
}

type BundleGroupRow = { slug: string; title: string; count: number; percent: number; discount: number; claim: number }

/** The discount rows of the summary: the engine's (a set shown per group as the builder counts it), or before its
 * first answer the sets and «Більше — вигідніше» counted in the browser. */
export function discountRowsOf(p: CartPrice | null, groups: BundleGroupRow[], volume: number) {
  // The engine's sets when it has answered (they match the cards), else the ones counted here
  const list: { slug: string; title: string; count: number; percent: number; discount: number; claim: number }[] = p?.sets
    ? p.sets.map((s) => ({ slug: s.slug, title: s.title, count: s.lines.length, percent: s.percent, discount: s.lines.reduce((x, l) => x + l.amount, 0), claim: s.claim }))
    : groups
  // Two sets of one builder: «… (2-й набір)» so the rows don't look doubled
  const setRows = list.map((g, i) => {
    const nth = list.slice(0, i + 1).filter((x) => x.slug === g.slug).length
    return { id: `set-${g.slug}-${g.claim}`, label: `${g.title}${nth > 1 ? ` (${nth}-й)` : ''}: ${g.count} шт. −${g.percent}%`, amount: g.discount }
  })
  if (!p) return [...setRows, ...(volume > 0 ? [{ id: 'volume', label: 'Більше — вигідніше', amount: volume }] : [])]
  return p.rows.flatMap((r) => {
    if (r.id === 'bundle' && setRows.length && setRows.reduce((s, x) => s + x.amount, 0) === r.amount) return setRows
    return [{ id: r.id, label: r.label, amount: r.amount }]
  })
}

/** «Ще 120 ₴ — і шейкер у подарунок»: the one hint nearest to come true (the engine sorts them; docs/DISCOUNTS.md
 * §5.2), a plain line in the goals box (./OrderTotals CartGoals) under the free-shipping progress. */
export function CartHints({ hints }: { hints: string[] }) {
  if (!hints.length) return null
  return (
    <ul aria-live="polite" className="flex flex-col gap-1.5">
      {hints.slice(0, 1).map((h) => (
        <li className="flex items-start gap-2 text-sm text-foreground" key={h}>
          <Sparkles aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.75} />
          <span>{h}</span>
        </li>
      ))}
    </ul>
  )
}

/**
 * A gift line from a «Подарунок» discount: photo, title, options, «1 ₴ — символічно», 1 ₴ with the price crossed out.
 * The gift arrives with the engine's answer, after the other lines, so its photo starts loading later: until it is
 * there (or when the gift has no photo, or it fails) a gift icon sits on the tile instead of an empty square. The photo
 * loads eagerly (lazy loading waited for the drawer's slide-in and left the tile blank on phones).
 */
export function GiftLine({ gift }: { gift: CartPrice['gifts'][number] }) {
  const href = gift.slug ? `/products/${gift.slug}${gift.variant ? `?variant=${gift.variant}` : ''}` : undefined
  const [broken, setBroken] = useState(false)
  return (
    <li className="flex gap-4 border-b border-border py-4 last:border-b-0">
      <div className="relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-secondary text-primary">
        <Gift aria-hidden className="size-7" strokeWidth={1.5} />
        {gift.image && !broken && (
          <Image alt="" className="object-cover" fill loading="eager" onError={() => setBroken(true)} sizes="80px" src={gift.image} />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        {href ? (
          <Link className="line-clamp-2 text-[15px] leading-snug font-medium text-heading hover:text-primary" href={href}>
            {gift.title}
          </Link>
        ) : (
          <p className="line-clamp-2 text-[15px] leading-snug font-medium text-heading">{gift.title}</p>
        )}
        {gift.options && <p className="mt-0.5 text-xs text-muted-foreground">{gift.options}</p>}
        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          {/* Why not 0 ₴: a fiscal register doesn't take a 0 ₴ line */}
          <span className="text-xs leading-tight text-muted-foreground">1 ₴ — символічно, для чека</span>
          <span className="flex flex-col items-end leading-tight tabular-nums">
            <span className="text-[15px] font-semibold text-sale">{formatUAH(gift.total)}</span>
            <s className="text-xs text-muted-foreground">
              <span className="sr-only">Звичайна ціна </span>
              {formatUAH(gift.price)}
            </s>
          </span>
        </div>
      </div>
    </li>
  )
}

export function FreeShipping({
  subtotal,
  freeByCode = false,
  threshold: own,
}: {
  subtotal: number
  freeByCode?: boolean
  /** The engine's lowest reachable threshold (a free-shipping discount may be lower than the shop's). */
  threshold?: number
}) {
  const shop = useFreeShipping()
  const threshold = own && own > 0 ? own : shop
  // No free delivery in the shop (0) and no free-shipping code: no bar
  if (!threshold && !freeByCode) return null
  // A free-shipping code (SPINSHIP) fills the bar like reaching the threshold.
  const left = freeByCode ? 0 : Math.max(0, threshold - subtotal)
  const progress = freeByCode ? 100 : Math.min(100, (subtotal / threshold) * 100)

  return (
    <div>
      <p aria-live="polite" className="mb-2 flex h-5 items-center gap-2 text-sm text-foreground">
        <Truck className="size-4 shrink-0 text-primary" strokeWidth={1.75} />
        {left > 0 ? (
          <span>
            Ще <b className="font-semibold text-heading tabular-nums">{formatUAH(left)}</b> до
            безкоштовної доставки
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

const media = (m: unknown) => (m && typeof m === 'object' ? (m as Media) : undefined)

/** The variant's own photo (gallery item tied to one of its options), else the first photo. */
export function lineImage(product: Product, variant: Variant | null) {
  const variantOptionIDs = (variant?.options ?? []).map((o) => (typeof o === 'object' ? o.id : o))
  const variantImage = product.gallery?.find((g) => {
    const id =
      g.variantOption && typeof g.variantOption === 'object' ? g.variantOption.id : g.variantOption
    return id != null && variantOptionIDs.includes(id)
  })
  return media(variantImage?.image) ?? media(product.gallery?.[0]?.image) ?? media(product.meta?.image)
}

/** «Чорний / 500 мл». */
export const lineOptions = (variant: Variant | null) =>
  (variant?.options ?? [])
    .map((o) => (typeof o === 'object' ? o.label : null))
    .filter(Boolean)
    .join(' / ')

export function CartLine({ item, product, variant, price, old, priced, inSets = 0 }: LineProps) {
  const flashRef = useRef<HTMLSpanElement>(null)
  // The product just added with «У кошик»: the line lights up softly once and scrolls into view
  useEffect(() => {
    const el = flashRef.current
    if (!el || !wasJustAdded(product.id, variant?.id)) return
    el.parentElement?.scrollIntoView({ block: 'nearest' })
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    el.animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }], {
      delay: 250,
      duration: 2200,
      easing: 'ease-out',
    })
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
  const setPart = inSets * price - all.filter((d) => d.id === 'bundle').reduce((s, d) => s + d.amount, 0)
  // After the line's own discounts; crossed out: the old price, or the price when only a discount lowers it
  const lineTotal = priced ? priced.total - (inSets ? setPart : 0) : price * quantity
  const crossed = old ? old * quantity : discounts.length ? price * quantity : null

  return (
    <li className="relative flex gap-4 border-b border-border py-4 last:border-b-0">
      <span aria-hidden className="pointer-events-none absolute -inset-x-2 inset-y-1.5 rounded-xl bg-primary/10 opacity-0" ref={flashRef} />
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
              className="line-clamp-2 text-[15px] leading-snug font-medium text-heading hover:text-primary"
              href={href}
            >
              {product.title}
            </Link>
            {options && <p className="mt-0.5 text-xs text-muted-foreground">{options}</p>}
            {discounts.map((d) => (
              <p className="mt-0.5 text-xs text-muted-foreground" key={d.id}>
                {d.title} · −{formatUAH(d.amount)}
              </p>
            ))}
          </div>
          <DeleteItemButton className="-mt-1 -mr-2" count={inSets ? quantity : undefined} item={item} />
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          <div
            aria-label={`Кількість: ${quantity}`}
            className="flex h-9 items-center rounded-[10px] border border-border bg-card"
            role="group"
          >
            <EditItemQuantityButton item={item} type="minus" />
            <span className="w-7 text-center text-sm text-heading tabular-nums">
              {quantity}
            </span>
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
