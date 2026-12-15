// Several products into the cart in one go (the quiz's «Додати все», the bundle builder): the ecommerce plugin's
// addItem is bound to the cart it saw when rendered — before a cart exists every call would create a new one — so
// each next item waits for the re-render and uses the fresh addItem. Browser-only React hook.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { useCallback, useEffect, useRef } from 'react'

export function useAddMany() {
  const { addItem, cart } = useCart()
  const add = useRef(addItem)
  const cartId = useRef<unknown>(cart?.id)
  useEffect(() => {
    add.current = addItem
    cartId.current = cart?.id
  }, [addItem, cart?.id])

  return useCallback(
    async (items: { product: number; variant?: number }[], onEach?: (done: number) => void) => {
      for (const [i, item] of items.entries()) {
        const had = cartId.current
        await add.current(item as never)
        // The first add may create the cart: wait (up to 3 s) until the hook sees it
        if (!had) {
          const t0 = Date.now()
          while (!cartId.current && Date.now() - t0 < 3000)
            await new Promise((r) => setTimeout(r, 50))
          await new Promise((r) => setTimeout(r, 0))
        }
        onEach?.(i + 1)
      }
    },
    [],
  )
}
