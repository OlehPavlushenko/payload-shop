// /account/wishlist «Обране» inside the cabinet (the cabinet menu stays on the left): the saved products of this
// browser (wishlist/WishlistGrid in its compact grid). The standalone /wishlist stays for the header heart and guests.
import type { Metadata } from 'next'
import React from 'react'

import { WishlistGrid } from '@/app/(app)/wishlist/WishlistGrid'

export default function AccountWishlistPage() {
  return (
    <>
      <div className="flex flex-col gap-1">
        <h2 className="font-heading text-2xl font-bold text-heading">Обране</h2>
        <p className="text-sm text-muted-foreground">Товари, які ви зберегли сердечком. Список зберігається на цьому пристрої.</p>
      </div>
      <WishlistGrid compact />
    </>
  )
}

export const metadata: Metadata = { title: 'Обране', robots: { index: false } }
