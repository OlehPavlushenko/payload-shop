// «У кошик» button for the product or the variant chosen in the URL: adds the given quantity, then shows
// «Додано в кошик» (CartAddedDialog: the drawer on desktop, a bottom panel on phones). Disabled (same size, text swaps) when out of stock or the cart already holds all of it.
// With subscribeDays (the buy box's «Підписка») the line's choice is kept in lib/subscriptions setSub.
// Uses the ecommerce plugin's useCart, useProductSelection and sonner for errors.
'use client'

import type { Product, Variant } from '@/payload-types'

import { useProductSelection } from '@/components/product/useProductSelection'
import { Button, type ButtonProps } from '@/components/ui/button'
import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { cn } from '@/utilities/cn'
import React, { useState } from 'react'
import { toast } from '@/lib/toast'

import { setSub } from '@/lib/subscriptions'

import { announceCartAdd } from './cartDrawer'
import { lineImage } from './lines'

/** How many of the product (or the chosen variant) the cart already holds, and how many more fit in stock. */
export function useCartRoom(product: Product) {
  const { cart } = useCart()
  const { selectedVariant, inventory, hasVariants } = useProductSelection(product)
  const inCart =
    cart?.items?.find((item) => {
      const productID = typeof item.product === 'object' ? item.product?.id : item.product
      if (productID !== product.id) return false
      if (!hasVariants) return true
      const variantID = typeof item.variant === 'object' ? item.variant?.id : item.variant
      return variantID === selectedVariant?.id
    })?.quantity ?? 0
  return { inCart, room: Math.max(0, inventory - inCart), inventory }
}

type Props = {
  product: Product
  quantity?: number
  className?: string
  size?: ButtonProps['size']
  /** «Підписка» chosen in the buy box: the added line becomes a subscription every N days (null = a one-time
   * purchase; undefined = leave the line's choice as it is). */
  subscribeDays?: number | null
}

export function AddToCart({ product, quantity = 1, className, size = 'lg', subscribeDays }: Props) {
  const { addItem, isLoading } = useCart()
  const { selectedVariant, hasVariants, price, optionsLabel } = useProductSelection(product)
  const { room, inventory } = useCartRoom(product)
  const [adding, setAdding] = useState(false)

  const soldOut = inventory <= 0 || (hasVariants && !selectedVariant)
  const disabled = soldOut || room <= 0 || isLoading || adding

  async function add() {
    setAdding(true)
    try {
      const count = Math.min(quantity, room)
      await addItem({ product: product.id, variant: selectedVariant?.id ?? undefined }, count)
      if (subscribeDays !== undefined)
        setSub(product.id, selectedVariant?.id ?? null, subscribeDays)
      // The chosen variant's own photo (as the cart line shows it), else the first photo
      const photo = lineImage(product, (selectedVariant as Variant | null) ?? null)
      announceCartAdd({
        productId: product.id,
        variantId: selectedVariant?.id ?? undefined,
        title: product.title,
        image: photo?.url ?? null,
        options: optionsLabel || undefined,
        price: price ?? 0,
        quantity: count,
        categories: product.categories,
      })
    } catch {
      toast.error('Не вдалося додати товар. Спробуйте ще раз.')
    } finally {
      setAdding(false)
    }
  }

  return (
    <Button
      className={cn('text-base', className)}
      disabled={disabled}
      onClick={add}
      size={size}
      type="button"
    >
      {/* In a narrow row the label shortens with «…» instead of pushing the row wider than the screen */}
      <span className="min-w-0 truncate">
        {soldOut ? 'Закінчився' : room <= 0 ? 'Усе вже в кошику' : 'У кошик'}
      </span>
    </Button>
  )
}
