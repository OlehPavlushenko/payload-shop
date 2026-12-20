// Plus/minus button of a cart line's quantity stepper (not above the stock; minus at 1 removes the line,
// like the plugin's decrementItem, leaving «Повернути» — ./RemovedLine). The tap area reaches 44 px high.
// Uses the ecommerce plugin's useCart and lucide icons.
'use client'

import { CartItem } from '@/components/Cart'
import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { cn } from '@/utilities/cn'
import { MinusIcon, PlusIcon } from 'lucide-react'
import React, { useMemo } from 'react'

import { removeWithUndo } from './RemovedLine'

export function EditItemQuantityButton({ type, item }: { item: CartItem; type: 'minus' | 'plus' }) {
  const { cart, decrementItem, incrementItem, isLoading } = useCart()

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
        'relative flex h-full w-9 flex-none items-center justify-center rounded-[8px] after:absolute after:-inset-y-1.5 after:inset-x-0 after:content-[""] text-heading transition-colors outline-none',
        'hover:text-primary focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-40',
      )}
      disabled={disabled || isLoading}
      onClick={() => {
        if (!item.id) return
        if (type === 'plus') void incrementItem(item.id)
        else {
          const id = item.id
          if (item.quantity <= 1) void removeWithUndo(item, cart?.items, () => decrementItem(id))
          else void decrementItem(id)
        }
      }}
      type="button"
    >
      {type === 'plus' ? <PlusIcon className="size-3.5" /> : <MinusIcon className="size-3.5" />}
    </button>
  )
}
