// The header's cart: the drawer (CartModal) and the «Додано до кошика» window (CartAddedDialog) next to it.
import React from 'react'

import { CartAddedDialog } from './CartAddedDialog'
import { CartModal } from '@/themes/active/CartDrawer'
import { Cart as CartType } from '@/payload-types'

export type CartItem = NonNullable<CartType['items']>[number]

export function Cart() {
  return (
    <>
      <CartModal />
      <CartAddedDialog />
    </>
  )
}
