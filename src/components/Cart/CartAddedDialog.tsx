// What happens after «У кошик» (CART_ADDED_EVENT from announceCartAdd in ./cartDrawer, sent once the photo has
// flown into the header cart):
// - desktop (≥768 px): the cart drawer opens at once and the added line lights up softly (markAddedLine →
//   CartLine's flash), so the buyer sees the cart itself, its totals and the gift progress;
// - phones: a compact bottom panel «Додано в кошик» (like Dawn's cart notification): the photo, name, options and
//   price, «Оформити замовлення» as the main button (the red order button, checkout/orderCta), then
//   «Продовжити покупки» and «Кошик (N)» (opens the drawer). A light dim without blur; Esc, the cross, a tap on the
//   dim or a page change close it.
// The shop has no setting for this yet (it would need a field in «Оформлення замовлення»); this is the default.
// The price is what the buyer will pay per unit: the automatic discount (usePromoBadge, as on the card) and «Більше —
// вигідніше» for the line's quantity (lib/quantityBreaks) taken off.
// Uses Radix Dialog, the ecommerce plugin's useCart, next/image, next/link, formatUAH, lucide icons.
'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Check, ChevronRight, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { closeOnLink } from '@/utilities/closeOnLink'
import React, { useEffect, useState } from 'react'

import { orderCta } from '@/components/checkout/orderCta'
import { formatUAH } from '@/lib/currency'
import { promoPrice } from '@/lib/discounts/promoBadges'
import { tiersFor, volumeDiscount } from '@/lib/quantityBreaks'
import type { Product } from '@/payload-types'
import { usePromoBadge, useShopVolume } from '@/providers/ShopSettings'
import { cn } from '@/utilities/cn'

import { CART_ADDED_EVENT, type CartAdded, markAddedLine, openCartDrawer } from './cartDrawer'

export function CartAddedDialog() {
  const [item, setItem] = useState<CartAdded | null>(null)
  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const cart = useCart().cart
  // The added line as the cart holds it: its product (categories, volume rules) and the quantity in the cart
  const line = item
    ? cart?.items?.find((l) => {
        const pid = typeof l.product === 'object' ? l.product?.id : l.product
        const vid =
          l.variant && typeof l.variant === 'object' ? l.variant.id : (l.variant ?? undefined)
        return pid === item.productId && (item.variantId ? vid === item.variantId : !vid)
      })
    : undefined
  const lineProduct = line && typeof line.product === 'object' ? (line.product as Product) : null
  const promo = usePromoBadge({
    id: item?.productId ?? 0,
    categories: item?.categories ?? lineProduct?.categories,
  })
  const shopVolume = useShopVolume()
  const base = item ? (promoPrice(promo, item.price) ?? item.price) : 0
  const qty = line?.quantity ?? item?.quantity ?? 1
  const off = item?.productId
    ? volumeDiscount([
        {
          product: item.productId,
          price: base,
          quantity: qty,
          tiers: tiersFor(lineProduct, shopVolume).tiers,
        },
      ])
    : 0
  const unit = qty > 0 ? Math.round((base * qty - off) / qty) : base
  const count = (cart?.items ?? []).reduce((n, i) => n + (i.quantity || 0), 0)

  useEffect(() => {
    const onAdd = (e: Event) => {
      const added = (e as CustomEvent<CartAdded>).detail
      markAddedLine(added)
      if (window.matchMedia('(min-width: 768px)').matches) {
        openCartDrawer()
        return
      }
      setItem(added)
      setOpen(true)
    }
    window.addEventListener(CART_ADDED_EVENT, onAdd)
    return () => window.removeEventListener(CART_ADDED_EVENT, onAdd)
  }, [])
  // Another page: the sheet closes (adjusted while rendering)
  const [shownOn, setShownOn] = useState(pathname)
  if (shownOn !== pathname) {
    setShownOn(pathname)
    setOpen(false)
  }

  return (
    <DialogPrimitive.Root onOpenChange={setOpen} open={open}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/25 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          onClickCapture={closeOnLink(() => setOpen(false))}
          className="fixed inset-x-0 bottom-0 z-50 flex flex-col gap-4 rounded-t-2xl bg-card px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-12px_40px_rgb(0_0_0/0.16)] outline-none data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=open]:duration-300"
        >
          <div className="flex items-center gap-2.5">
            <span className="flex size-6 items-center justify-center rounded-full bg-primary/10 text-primary">
              <Check aria-hidden className="size-3.5" strokeWidth={2.6} />
            </span>
            <DialogPrimitive.Title className="flex-1 text-[15px] font-semibold text-heading">
              Додано в кошик
            </DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Закрити"
              className="-mr-2 flex size-9 items-center justify-center rounded-full text-heading outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <X className="size-5" strokeWidth={1.8} />
            </DialogPrimitive.Close>
          </div>

          {item && (
            <div className="flex items-start gap-3.5">
              <span className="relative size-16 shrink-0 overflow-hidden rounded-[10px] bg-secondary">
                {item.image && (
                  <Image
                    alt=""
                    className="object-cover"
                    fill
                    loading="eager"
                    sizes="64px"
                    src={item.image}
                  />
                )}
              </span>
              <span className="min-w-0 flex-1 pt-0.5 text-sm leading-snug">
                <span className="line-clamp-2 font-medium text-heading">{item.title}</span>
                {item.options && (
                  <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                    {item.options}
                  </span>
                )}
              </span>
              <b className="shrink-0 pt-0.5 text-[15px] font-semibold text-heading tabular-nums">
                {item.quantity > 1 && (
                  <span className="font-normal text-muted-foreground">{item.quantity} × </span>
                )}
                {formatUAH(unit)}
              </b>
            </div>
          )}

          <Link
            className={cn(
              orderCta,
              'flex items-center justify-center px-5 outline-none focus-visible:ring-[3px] focus-visible:ring-sale/30',
            )}
            href="/checkout"
          >
            Оформити замовлення
          </Link>
          <div className="-mt-1 flex items-center justify-between gap-3 text-sm">
            <DialogPrimitive.Close className="h-10 rounded-sm text-heading underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50">
              Продовжити покупки
            </DialogPrimitive.Close>
            <button
              className="inline-flex h-10 items-center gap-1 rounded-sm font-medium text-heading outline-none hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50"
              onClick={() => {
                setOpen(false)
                openCartDrawer()
              }}
              type="button"
            >
              Кошик
              {count > 0 && <span className="text-muted-foreground tabular-nums">({count})</span>}
              <ChevronRight aria-hidden className="size-4" />
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
