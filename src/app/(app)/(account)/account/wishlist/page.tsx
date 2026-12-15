// /account/wishlist «Обране» inside the cabinet (the cabinet menu stays on the left): the saved products of this
// browser as a compact list (components/account/WishlistList). The standalone /wishlist (a grid of cards) stays for
// the header heart and guests; the list links to it.
import type { Metadata } from 'next'
import React from 'react'

import { WishlistList } from '@/components/account/WishlistList'
import { AccountHeading } from '@/components/account/AccountHeading'

export default function AccountWishlistPage() {
  return (
    <>
      <AccountHeading
        text="Товари, які ви зберегли сердечком. Список з вами на будь-якому пристрої."
        title="Обране"
      />
      <WishlistList />
    </>
  )
}

export const metadata: Metadata = { title: 'Обране', robots: { index: false } }
