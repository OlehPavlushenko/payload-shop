// «Повторити замовлення»: puts the order's goods back into the cart (same quantities and variants) and opens the
// cart drawer; goods no longer sold are skipped with a note. The label stays the same width while it works.
// Client component on the ecommerce plugin's useCart; sonner toast.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { RotateCcw } from 'lucide-react'
import React, { useState } from 'react'
import { toast } from '@/lib/toast'

import { openCartDrawer } from '@/components/Cart/cartDrawer'
import { Button } from '@/components/ui/button'
import { cn } from '@/utilities/cn'

type Line = { product: number; variant: number | null; quantity: number }

export function RepeatOrderButton({
  lines,
  className,
  size = 'default',
}: {
  lines: Line[]
  className?: string
  size?: 'default' | 'sm' | 'lg'
}) {
  const { addItem } = useCart()
  const [busy, setBusy] = useState(false)

  async function repeat() {
    setBusy(true)
    let added = 0
    for (const l of lines) {
      try {
        await addItem(
          { product: l.product, ...(l.variant ? { variant: l.variant } : {}) },
          l.quantity,
        )
        added++
      } catch {
        // sold out or removed: skip it
      }
    }
    setBusy(false)
    if (!added) return toast.error('Ці товари зараз недоступні.')
    if (added < lines.length) toast.message('Деяких товарів уже немає — додали решту.')
    openCartDrawer()
  }

  return (
    <Button
      className={cn('relative', className)}
      disabled={busy}
      onClick={repeat}
      size={size}
      type="button"
      variant="outline"
    >
      <span className={cn('inline-flex items-center gap-2', busy && 'invisible')}>
        <RotateCcw aria-hidden className="size-4" />
        Повторити замовлення
      </span>
      {busy && <span className="absolute inset-0 grid place-items-center">Додаємо…</span>}
    </Button>
  )
}
