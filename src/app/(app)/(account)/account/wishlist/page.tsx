// /account/wishlist «Обране» inside the cabinet (the cabinet menu stays on the left): the saved products of this
// browser as a compact list (components/account/WishlistList). The standalone /wishlist (a grid of cards) stays for
// the header heart and guests; the list links to it.
import type { Metadata } from 'next'
import React from 'react'

import { WishlistList } from '@/components/account/WishlistList'

export default function AccountWishlistPage() {
  return (
    <>
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-2xl font-bold text-heading">Обране</h2>
        <p className="text-sm text-muted-foreground">Товари, які ви зберегли сердечком. Список зберігається у вашому кабінеті — він з вами на будь-якому пристрої.</p>
      </div>
      <WishlistList />
    </>
  )
}

export const metadata: Metadata = { title: 'Обране', robots: { index: false } }
