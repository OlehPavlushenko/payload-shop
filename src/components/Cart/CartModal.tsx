// Cart drawer in the theme's «floating» style (sections/cart-drawer.liquid + cart-drawer/floating.scss): a
// rounded panel standing off the screen edges. Header: «Кошик (N)» and the free-shipping progress. Body
// (scrolls): lines (photo with «−N%» on sale, title, options, remove, quantity stepper, line price with the
// old price crossed out) and the upsell slider «Вам також сподобається». Footer on the tinted surface:
// the promo code (components/Discount: field, «Знижка за кодом», total after it), the «Збери свій набір» sets
// (lib/bundles), a soft red «Ви економите N ₴» pill (sale prices + sets + «Більше — вигідніше» + the code),
// «Отримаєте завтра…» (DeliveryEstimate), the delivery note, «Оформити — <total>» and «Продовжити покупки».
// On desktop a «Рекомендуємо» panel stands to the left of the drawer (CartRecommend).
// Empty: a bag, «Ваш кошик порожній», «Продовжити покупки» (and the upsell). Exports useCartLines, CartLine and
// FreeShipping for the checkout page's order summary.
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
import { ShoppingBag, Truck } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useEffect, useMemo, useState } from 'react'

import type { CartItem } from './index'
import { CART_OPEN_EVENT, setDrawerOpen } from './cartDrawer'
import { CartRecommend } from './CartRecommend'
import { CartUpsell } from './CartUpsell'
import { DeleteItemButton } from './DeleteItemButton'
import { EditItemQuantityButton } from './EditItemQuantityButton'
import { OpenCartButton } from './OpenCart'
import { useCompareAtPrices } from './useCartExtras'
import { useBundleDiscount } from '@/components/bundles/useBundles'
import { PromoCodeField } from '@/components/Discount/PromoCodeField'
import { useDiscount } from '@/components/Discount/useDiscount'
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
    window.addEventListener(CART_OPEN_EVENT, open)
    return () => window.removeEventListener(CART_OPEN_EVENT, open)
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
  } = useCartLines(cart)
  // Goods after the sets and «Більше — вигідніше»: what the promo code and free delivery count from
  const goods = subtotal - bundle - volume
  const promo = useDiscount(goods)
  const total = Math.max(0, goods - promo.discount)
  const allSavings = savings + bundle + volume + (promo.result?.valid ? promo.discount : 0)

  return (
    <Sheet onOpenChange={setIsOpen} open={isOpen}>
      <SheetTrigger asChild>
        <OpenCartButton quantity={totalQuantity || undefined} />
      </SheetTrigger>

      <SheetContent className="top-2 right-2 bottom-2 h-auto w-[calc(100%-1rem)] gap-0 overflow-visible rounded-2xl border-0 bg-transparent shadow-none sm:top-4 sm:right-4 sm:bottom-4 sm:max-w-[420px] [&>button:last-child]:top-5 [&>button:last-child]:right-5 [&>button:last-child]:flex [&>button:last-child]:size-9 [&>button:last-child]:items-center [&>button:last-child]:justify-center [&>button:last-child]:rounded-full [&>button:last-child]:opacity-100 [&>button:last-child]:hover:bg-muted [&>button:last-child>svg]:size-5">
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
            {items.length > 0 && <FreeShipping freeByCode={promo.freeShipping} subtotal={goods} />}
          </SheetHeader>

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5">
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
                {lines.map((line, i) => (
                  <CartLine key={line.item.id ?? i} {...line} />
                ))}
              </ul>
            )}
            <div className="border-t border-border">
              <CartUpsell inCartIDs={productIDs} />
            </div>
          </div>

          {items.length > 0 && (
            <div className="bg-muted px-5 pt-3 pb-5">
              <PromoCodeField className="mb-2" state={promo} />
              {bundleGroups.map((g) => (
                <div
                  className="mb-1 flex items-baseline justify-between gap-3 text-sm"
                  key={g.slug + g.count}
                >
                  <span className="text-muted-foreground">
                    {g.title}: {g.count} шт. −{g.percent}%
                  </span>
                  <span className="font-semibold text-sale tabular-nums">
                    −{formatUAH(g.discount)}
                  </span>
                </div>
              ))}
              {volume > 0 && (
                <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-muted-foreground">Більше — вигідніше</span>
                  <span className="font-semibold text-sale tabular-nums">−{formatUAH(volume)}</span>
                </div>
              )}
              {promo.discount > 0 && promo.result?.valid && (
                <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                  <span className="text-muted-foreground">Знижка за кодом {promo.result.code}</span>
                  <span className="font-semibold text-sale tabular-nums">
                    −{formatUAH(promo.discount)}
                  </span>
                </div>
              )}
              {/* Everything the buyer saves: sale prices, the sets, «Більше — вигідніше» and the code */}
              {allSavings > 0 && (
                <p className="mb-2 rounded-full bg-sale/10 px-3 py-1.5 text-sm font-semibold text-sale tabular-nums">
                  Ви економите {formatUAH(allSavings)}
                </p>
              )}
              <DeliveryEstimate className="mb-1" compact />
              <p className="mb-3 min-h-5 text-sm text-muted-foreground">
                Доставку розраховуємо під час оформлення
              </p>
              {onCheckout ? (
                <Button
                  className="w-full text-base tabular-nums"
                  onClick={() => setIsOpen(false)}
                  size="lg"
                  type="button"
                >
                  Продовжити оформлення — {formatUAH(total)}
                </Button>
              ) : (
                <Button asChild className="w-full text-base tabular-nums" size="lg">
                  <Link href="/checkout">Оформити — {formatUAH(total)}</Link>
                </Button>
              )}
              <SheetClose asChild>
                <button
                  className="mx-auto mt-3 block rounded-sm text-sm text-heading underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50"
                  type="button"
                >
                  Продовжити покупки
                </button>
              </SheetClose>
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
    bundleClaims: sets.claims,
  }
}

export function FreeShipping({
  subtotal,
  freeByCode = false,
}: {
  subtotal: number
  freeByCode?: boolean
}) {
  const threshold = useFreeShipping()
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
        className="h-1.5 overflow-hidden rounded-full bg-muted"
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
}

export function CartLine({ item, product, variant, price, old }: LineProps) {
  const media = (m: unknown) => (m && typeof m === 'object' ? (m as Media) : undefined)

  // The variant's own photo (gallery item tied to one of its options), else the first photo.
  const variantOptionIDs = (variant?.options ?? []).map((o) => (typeof o === 'object' ? o.id : o))
  const variantImage = product.gallery?.find((g) => {
    const id =
      g.variantOption && typeof g.variantOption === 'object' ? g.variantOption.id : g.variantOption
    return id != null && variantOptionIDs.includes(id)
  })
  const image =
    media(variantImage?.image) ?? media(product.gallery?.[0]?.image) ?? media(product.meta?.image)

  const options = (variant?.options ?? [])
    .map((o) => (typeof o === 'object' ? o.label : null))
    .filter(Boolean)
    .join(' / ')
  const href = `/products/${product.slug}${variant ? `?variant=${variant.id}` : ''}`
  const percent = discountPercent(price, old)

  return (
    <li className="flex gap-4 border-b border-border py-4 last:border-b-0">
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
          </div>
          <DeleteItemButton className="-mt-1 -mr-2" item={item} />
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          <div
            aria-label={`Кількість: ${item.quantity}`}
            className="flex h-9 items-center rounded-[10px] border border-border bg-card"
            role="group"
          >
            <EditItemQuantityButton item={item} type="minus" />
            <span className="w-7 text-center text-sm text-heading tabular-nums">
              {item.quantity}
            </span>
            <EditItemQuantityButton item={item} type="plus" />
          </div>
          <span className="flex flex-col items-end leading-tight tabular-nums">
            <span
              className={
                old
                  ? 'text-[15px] font-semibold text-sale'
                  : 'text-[15px] font-semibold text-heading'
              }
            >
              {formatUAH(price * item.quantity)}
            </span>
            {old && (
              <s className="text-xs text-muted-foreground">
                <span className="sr-only">Звичайна ціна </span>
                {formatUAH(old * item.quantity)}
              </s>
            )}
          </span>
        </div>
      </div>
    </li>
  )
}
