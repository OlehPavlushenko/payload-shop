// Cart drawer (BioHarmony look): «Кошик» with the item count, a free-shipping progress bar, lines (photo,
// title linking to the product, chosen options, quantity stepper, line price, remove), the total «Разом»
// with «Оформити замовлення» and «Продовжити покупки»; an empty state with «До каталогу». Opens from the
// header button or the CART_OPEN_EVENT (after «У кошик»). Uses the ecommerce plugin's useCart, ui/sheet,
// next/image, formatUAH and FREE_SHIPPING_THRESHOLD.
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
import { FREE_SHIPPING_THRESHOLD } from '@/lib/shipping'
import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { ShoppingBag, Truck } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useEffect, useMemo, useState } from 'react'

import type { CartItem } from './index'
import { CART_OPEN_EVENT } from './cartDrawer'
import { DeleteItemButton } from './DeleteItemButton'
import { EditItemQuantityButton } from './EditItemQuantityButton'
import { OpenCartButton } from './OpenCart'

export function CartModal() {
  const cart = useCart().cart as Cart | undefined
  const [isOpen, setIsOpen] = useState(false)
  const pathname = usePathname()

  // Close on navigation (e.g. a product link or «До каталогу»); open on «У кошик».
  useEffect(() => setIsOpen(false), [pathname])
  useEffect(() => {
    const open = () => setIsOpen(true)
    window.addEventListener(CART_OPEN_EVENT, open)
    return () => window.removeEventListener(CART_OPEN_EVENT, open)
  }, [])

  const items = useMemo(
    () => (cart?.items ?? []).filter((item) => item.product && typeof item.product === 'object'),
    [cart],
  )
  const totalQuantity = items.reduce((sum, item) => sum + (item.quantity || 0), 0)
  const subtotal = cart?.subtotal ?? 0

  return (
    <Sheet onOpenChange={setIsOpen} open={isOpen}>
      <SheetTrigger asChild>
        <OpenCartButton quantity={totalQuantity || undefined} />
      </SheetTrigger>

      <SheetContent className="w-full gap-0 bg-background sm:max-w-[440px]">
        <SheetHeader className="border-b border-border px-5 py-5 pr-14">
          <SheetTitle className="flex items-baseline gap-2 font-heading text-2xl font-bold text-heading">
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
        </SheetHeader>

        {!items.length ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 pb-16 text-center">
            <span className="flex size-20 items-center justify-center rounded-full bg-secondary text-primary">
              <ShoppingBag className="size-9" strokeWidth={1.5} />
            </span>
            <div>
              <p className="font-heading text-xl font-bold text-heading">Ваш кошик порожній</p>
              <p className="mt-1.5 text-sm text-muted-foreground">
                Додайте товари з каталогу — відправимо за 1 робочий день.
              </p>
            </div>
            <Button asChild className="mt-2 px-8" size="lg">
              <Link href="/shop">До каталогу</Link>
            </Button>
          </div>
        ) : (
          <>
            <FreeShipping subtotal={subtotal} />

            <ul aria-label="Товари в кошику" className="flex-1 overflow-y-auto px-5">
              {items.map((item, i) => (
                <CartLine item={item} key={item.id ?? i} />
              ))}
            </ul>

            <div className="border-t border-border bg-card px-5 pt-4 pb-5">
              <div className="mb-1 flex items-baseline justify-between">
                <span className="text-base font-semibold text-heading">Разом</span>
                <span className="font-heading text-xl font-bold text-heading tabular-nums">
                  {formatUAH(subtotal)}
                </span>
              </div>
              <p className="mb-4 text-xs text-muted-foreground">
                Доставку і оплату оберете під час оформлення.
              </p>
              <Button asChild className="w-full text-base" size="lg">
                <Link href="/checkout">Оформити замовлення</Link>
              </Button>
              <SheetClose asChild>
                <Button className="mt-2 w-full" variant="ghost">
                  Продовжити покупки
                </Button>
              </SheetClose>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

function FreeShipping({ subtotal }: { subtotal: number }) {
  const left = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal)
  const progress = Math.min(100, (subtotal / FREE_SHIPPING_THRESHOLD) * 100)

  return (
    <div className="border-b border-border px-5 py-4">
      <p className="mb-2.5 flex items-center gap-2 text-sm text-foreground" aria-live="polite">
        <Truck className="size-4 shrink-0 text-primary" strokeWidth={1.75} />
        {left > 0 ? (
          <span>
            До безкоштовної доставки залишилось{' '}
            <b className="font-semibold text-heading tabular-nums">{formatUAH(left)}</b>
          </span>
        ) : (
          <span className="font-semibold text-primary">Доставка безкоштовна</span>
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

function CartLine({ item }: { item: CartItem }) {
  const product = item.product as Product
  const variant = item.variant && typeof item.variant === 'object' ? (item.variant as Variant) : null
  const media = (m: unknown) => (m && typeof m === 'object' ? (m as Media) : undefined)

  // The variant's own photo (gallery item tied to one of its options), else the first photo.
  const variantOptionIDs = (variant?.options ?? []).map((o) => (typeof o === 'object' ? o.id : o))
  const variantImage = product.gallery?.find((g) => {
    const id = g.variantOption && typeof g.variantOption === 'object' ? g.variantOption.id : g.variantOption
    return id != null && variantOptionIDs.includes(id)
  })
  const image =
    media(variantImage?.image) ?? media(product.gallery?.[0]?.image) ?? media(product.meta?.image)

  const price = (variant ? variant.priceInUAH : product.priceInUAH) ?? 0
  const options = (variant?.options ?? [])
    .map((o) => (typeof o === 'object' ? o.label : null))
    .filter(Boolean)
    .join(' / ')
  const href = `/products/${product.slug}${variant ? `?variant=${variant.id}` : ''}`

  return (
    <li className="flex gap-4 border-b border-border py-4 last:border-b-0">
      <Link
        className="relative size-20 shrink-0 overflow-hidden rounded-[10px] bg-secondary"
        href={href}
        tabIndex={-1}
      >
        {image?.url && (
          <Image
            alt={image.alt || product.title}
            className="object-cover"
            fill
            sizes="80px"
            src={image.url}
          />
        )}
      </Link>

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
            <span className="w-7 text-center text-sm text-heading tabular-nums">{item.quantity}</span>
            <EditItemQuantityButton item={item} type="plus" />
          </div>
          <span className="text-[15px] font-semibold text-heading tabular-nums">
            {formatUAH(price * item.quantity)}
          </span>
        </div>
      </div>
    </li>
  )
}
