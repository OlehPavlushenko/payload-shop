// «Додано до кошика» — the window BioHarmony shows after «У кошик» (the Loyalty theme's cart notification): a
// white card in the middle of the screen over the blurred page, a check, the product's photo, name, options and
// price, the red «Оформити замовлення» (→ /checkout) and «Продовжити покупки» (closes). Opens on the
// CART_ADDED_EVENT any «У кошик» sends (announceCartAdd in ./cartDrawer); Esc, the cross or a click outside
// close it. Uses Radix Dialog, next/image, next/link, formatUAH.
'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Check, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useEffect, useState } from 'react'

import { formatUAH } from '@/lib/currency'

import { CART_ADDED_EVENT, type CartAdded } from './cartDrawer'

export function CartAddedDialog() {
  const [item, setItem] = useState<CartAdded | null>(null)
  const [open, setOpen] = useState(false)
  const pathname = usePathname()

  useEffect(() => {
    const onAdd = (e: Event) => {
      setItem((e as CustomEvent<CartAdded>).detail)
      setOpen(true)
    }
    window.addEventListener(CART_ADDED_EVENT, onAdd)
    return () => window.removeEventListener(CART_ADDED_EVENT, onAdd)
  }, [])
  useEffect(() => setOpen(false), [pathname])

  return (
    <DialogPrimitive.Root onOpenChange={setOpen} open={open}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/15 backdrop-blur-[6px] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed top-1/2 left-1/2 z-50 flex w-[calc(100%-2.5rem)] max-w-[520px] -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-2xl bg-card p-6 shadow-[0_24px_60px_rgb(0_0_0/0.18)] outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <div className="flex items-center gap-3">
            <Check className="size-5 text-primary" strokeWidth={2.2} />
            <DialogPrimitive.Title className="flex-1 text-base font-semibold text-heading">Додано до кошика</DialogPrimitive.Title>
            <DialogPrimitive.Close
              aria-label="Закрити"
              className="-mr-2 flex size-9 items-center justify-center rounded-full text-heading outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <X className="size-5" strokeWidth={1.8} />
            </DialogPrimitive.Close>
          </div>

          {item && (
            <div className="flex items-center gap-4">
              <span className="relative size-20 shrink-0 overflow-hidden rounded-[10px] bg-secondary">
                {item.image && <Image alt="" className="object-cover" fill sizes="80px" src={item.image} />}
              </span>
              <span className="min-w-0 text-[15px] leading-snug">
                <span className="line-clamp-2 text-heading">{item.title}</span>
                {item.options && <span className="block text-xs text-muted-foreground">{item.options}</span>}
                <b className="mt-1 block font-semibold text-heading tabular-nums">
                  {item.quantity > 1 && <span className="font-normal text-muted-foreground">{item.quantity} × </span>}
                  {formatUAH(item.price)}
                </b>
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-2">
            <Link
              className="flex h-12 items-center justify-center rounded-[var(--radius)] bg-sale px-5 text-[15px] font-semibold text-white shadow-[0_10px_24px_rgb(188_71_73/0.28)] transition-colors outline-none hover:bg-sale/90 focus-visible:ring-[3px] focus-visible:ring-ring/50"
              href="/checkout"
            >
              Оформити замовлення
            </Link>
            <DialogPrimitive.Close className="h-12 rounded-[var(--radius)] text-[15px] text-heading outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50">
              Продовжити покупки
            </DialogPrimitive.Close>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
