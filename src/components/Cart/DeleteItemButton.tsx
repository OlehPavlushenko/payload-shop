// Button that removes a line from the cart (a small bin icon); with `count` it takes only that many units away
// (the rest of the line belongs to a «Збери свій набір» set). A whole line removed leaves «Повернути» (./RemovedLine).
// The tap area is 44 px around the 32 px icon. Uses the ecommerce plugin's useCart.
'use client'

import type { CartItem } from '@/components/Cart'
import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { cn } from '@/utilities/cn'
import { Trash2 } from 'lucide-react'
import React from 'react'

import { removeWithUndo } from './RemovedLine'

export function DeleteItemButton({
  item,
  className,
  count,
}: {
  item: CartItem
  className?: string
  count?: number
}) {
  const { cart, decrementItem, isLoading, removeItem } = useCart()
  const itemId = item.id

  return (
    <button
      aria-label="Видалити товар з кошика"
      className={cn(
        'relative flex size-8 items-center justify-center rounded-full after:absolute after:-inset-1.5 after:content-[""] text-muted-foreground transition-colors outline-none',
        'hover:bg-muted hover:text-heading focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40',
        className,
      )}
      disabled={!itemId || isLoading}
      onClick={async () => {
        if (!itemId) return
        if (!count) return removeWithUndo(item, cart?.items, () => removeItem(itemId))
        // Each decrement is an atomic $inc on the server, so they can follow each other
        for (let k = 0; k < count; k++) await decrementItem(itemId)
      }}
      type="button"
    >
      <Trash2 className="size-4" strokeWidth={1.75} />
    </button>
  )
}
