// The order's item list on the checkout (editable lines: quantity, remove), shared by the desktop summary column and
// the phone's collapsible «Ваше замовлення» bar: the first 3 rows, then «Показати ще N» / «Згорнути» (N = hidden
// items, not heading rows such as «Подарунок до замовлення», li[data-label]), and a quiet «Продовжити покупки» link
// back to the catalogue (it used to sit in the header, where it looked like an exit). Uses Cart/CartSets and lucide.
'use client'

import { ArrowLeft, ChevronDown } from 'lucide-react'
import Link from 'next/link'
import React, { useEffect, useRef, useState } from 'react'

import { CartItems } from '@/components/Cart/CartSets'
import type { useCartLines } from '@/components/Cart/lines'
import type { CartPricingState } from '@/components/Discount/useCartPricing'
import { cn } from '@/utilities/cn'

type Props = {
  cart: ReturnType<typeof useCartLines>
  priced: CartPricingState['priced']
  limit?: boolean
}

export function OrderItems({ cart, priced, limit = true }: Props) {
  const { lines, bundleGroups, bundlePartial } = cart
  const [allItems, setAllItems] = useState(!limit)
  const [hiddenCount, setHiddenCount] = useState(0)
  const itemsRef = useRef<HTMLUListElement>(null)
  useEffect(() => {
    const ul = itemsRef.current
    if (!ul) return
    const count = () =>
      setHiddenCount(
        [...ul.children].slice(3).filter((li) => !li.hasAttribute('data-label')).length,
      )
    count()
    const mo = new MutationObserver(count)
    mo.observe(ul, { childList: true })
    return () => mo.disconnect()
  })

  return (
    <div>
      <ul
        aria-label="Товари"
        className={cn(
          '-my-2',
          !allItems && '[&>li:nth-child(3)[data-label]]:hidden [&>li:nth-child(n+4)]:hidden',
        )}
        id="co-items"
        ref={itemsRef}
      >
        <CartItems groups={bundleGroups} lines={lines} partial={bundlePartial} priced={priced} />
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        {limit && hiddenCount > 0 ? (
          <button
            aria-controls="co-items"
            aria-expanded={allItems}
            className="inline-flex items-center gap-1 text-sm font-medium text-heading underline-offset-4 hover:text-primary hover:underline"
            onClick={() => setAllItems(!allItems)}
            type="button"
          >
            {allItems ? 'Згорнути' : `Показати ще ${hiddenCount}`}
            <ChevronDown
              aria-hidden
              className={cn('size-4 transition-transform', allItems && 'rotate-180')}
            />
          </button>
        ) : (
          <span />
        )}
        <Link
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
          href="/shop"
        >
          <ArrowLeft aria-hidden className="size-3.5" />
          Продовжити покупки
        </Link>
      </div>
    </div>
  )
}
