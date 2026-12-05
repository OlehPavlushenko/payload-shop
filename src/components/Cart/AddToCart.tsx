// «У кошик» button for the product or the variant chosen in the URL: adds the given quantity, then shows
// «Додано в кошик» (CartAddedDialog: the drawer on desktop, a bottom panel on phones). Disabled (same size, text swaps) when out of stock or the cart already holds all of it.
// Uses the ecommerce plugin's useCart, useProductSelection and sonner for errors.
'use client'

import type { Product } from '@/payload-types'

import { useProductSelection } from '@/components/product/useProductSelection'
import { Button, type ButtonProps } from '@/components/ui/button'
import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { cn } from '@/utilities/cn'
import React, { useState } from 'react'
import { toast } from 'sonner'

import { announceCartAdd } from './cartDrawer'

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
}

export function AddToCart({ product, quantity = 1, className, size = 'lg' }: Props) {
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
      const photo = product.gallery?.find((g) => typeof g.image === 'object' && g.image?.url)?.image
      announceCartAdd({
        productId: product.id,
        variantId: selectedVariant?.id ?? undefined,
        title: product.title,
        image: typeof photo === 'object' ? photo?.url : null,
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
      <span className="min-w-0 truncate">{soldOut ? 'Немає в наявності' : room <= 0 ? 'Усе вже в кошику' : 'У кошик'}</span>
    </Button>
  )
}
