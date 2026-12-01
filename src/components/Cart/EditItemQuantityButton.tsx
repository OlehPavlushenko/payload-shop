// Plus/minus button of a cart line's quantity stepper (not above the stock; minus at 1 removes the line,
// like the plugin's decrementItem). Uses the ecommerce plugin's useCart and lucide icons.
'use client'

import { CartItem } from '@/components/Cart'
import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { cn } from '@/utilities/cn'
import { MinusIcon, PlusIcon } from 'lucide-react'
import React, { useMemo } from 'react'

export function EditItemQuantityButton({ type, item }: { item: CartItem; type: 'minus' | 'plus' }) {
  const { decrementItem, incrementItem, isLoading } = useCart()

  const disabled = useMemo(() => {
    if (!item.id) return true

    const target =
      item.variant && typeof item.variant === 'object'
        ? item.variant
        : item.product && typeof item.product === 'object'
          ? item.product
          : null

    if (type === 'plus' && target && typeof target.inventory === 'number') {
      return item.quantity >= target.inventory
    }

    return false
  }, [item, type])

  return (
    <button
      aria-label={type === 'plus' ? 'Збільшити кількість' : 'Зменшити кількість'}
      className={cn(
        'flex h-full w-9 flex-none items-center justify-center rounded-[8px] text-heading transition-colors outline-none',
        'hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40',
      )}
      disabled={disabled || isLoading}
      onClick={() => {
        if (!item.id) return
        if (type === 'plus') incrementItem(item.id)
        else decrementItem(item.id)
      }}
      type="button"
    >
      {type === 'plus' ? <PlusIcon className="size-3.5" /> : <MinusIcon className="size-3.5" />}
    </button>
  )
}
