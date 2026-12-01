// Button that removes a line from the cart (a small bin icon). Uses the ecommerce plugin's useCart.
'use client'

import type { CartItem } from '@/components/Cart'
import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { cn } from '@/utilities/cn'
import { Trash2 } from 'lucide-react'
import React from 'react'

export function DeleteItemButton({ item, className }: { item: CartItem; className?: string }) {
  const { isLoading, removeItem } = useCart()
  const itemId = item.id

  return (
    <button
      aria-label="Видалити товар з кошика"
      className={cn(
        'flex size-8 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none',
        'hover:bg-muted hover:text-heading focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40',
        className,
      )}
      disabled={!itemId || isLoading}
      onClick={() => {
        if (itemId) removeItem(itemId)
      }}
      type="button"
    >
      <Trash2 className="size-4" strokeWidth={1.75} />
    </button>
  )
}
