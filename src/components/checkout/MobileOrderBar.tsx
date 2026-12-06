// Phones and tablets: the order at the top of the checkout as one collapsible card (like big shops' «Show order
// summary»): closed — up to three overlapping product photos, «Ваше замовлення», «N товарів · sum» and a chevron,
// so the buyer always sees what and for how much; open — the editable lines (./OrderItems, all of them) with
// «Продовжити покупки». The panel opens by animating grid rows (no height jumps in the steps below, they move down
// smoothly). The totals, codes and the pay button wait at the end of the page (./SummaryColumn without items).
// Uses Cart/lines (lineImage), components/Media, formatUAH and lucide.
'use client'

import { ChevronDown, ShoppingBag } from 'lucide-react'
import React from 'react'

import { lineImage, type useCartLines } from '@/components/Cart/lines'
import type { CartPricingState } from '@/components/Discount/useCartPricing'
import { Media } from '@/components/Media'
import { formatUAH } from '@/lib/currency'
import { pluralUk } from '@/lib/plural'
import { cn } from '@/utilities/cn'

import { OrderItems } from './OrderItems'

const GOODS: [string, string, string] = ['товар', 'товари', 'товарів']

type Props = {
  cart: ReturnType<typeof useCartLines>
  priced: CartPricingState['priced']
  total: number
  open: boolean
  setOpen: (v: boolean) => void
}

export function MobileOrderBar({ cart, priced, total, open, setOpen }: Props) {
  const photos = cart.lines.slice(0, 3).map((l) => lineImage(l.product, l.variant))
  const n = cart.totalQuantity
  return (
    <section
      aria-label="Ваше замовлення"
      className="mb-4 scroll-mt-4 overflow-hidden rounded-[var(--radius)] bg-card shadow-[0_1px_2px_rgb(31_51_32/0.04),0_8px_24px_rgb(31_51_32/0.06)]"
      id="co-order"
    >
      <button
        aria-controls="co-order-panel"
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left md:px-8"
        onClick={() => setOpen(!open)}
        type="button"
      >
        <span aria-hidden className="flex shrink-0 -space-x-4">
          {photos.map((m, i) => (
            <span
              className="relative size-10 overflow-hidden rounded-lg border-2 border-card bg-secondary shadow-sm"
              key={i}
              style={{ zIndex: 3 - i }}
            >
              {m ? (
                <Media fill imgClassName="object-cover" resource={m} size="40px" />
              ) : (
                <ShoppingBag className="m-auto size-4 text-muted-foreground" />
              )}
            </span>
          ))}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-heading">
            Ваше замовлення
          </span>
          <span className="mt-0.5 block truncate text-[13px] text-muted-foreground tabular-nums">
            {n} {pluralUk(n, GOODS)} ·{' '}
            <b className="font-semibold text-heading">{formatUAH(total)}</b>
          </span>
        </span>
        <span className="sr-only">{open ? 'Згорнути' : 'Переглянути'}</span>
        <ChevronDown
          aria-hidden
          className={cn(
            'size-5 shrink-0 text-muted-foreground transition-transform duration-200',
            open && 'rotate-180',
          )}
        />
      </button>
      <div
        className={cn(
          'grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
        id="co-order-panel"
        inert={!open}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="border-t px-4 pt-4 pb-4 md:px-8">
            <OrderItems cart={cart} limit={false} priced={priced} />
          </div>
        </div>
      </div>
    </section>
  )
}
