// /wishlist («Обране»): a light-green band with breadcrumbs, the h1 and a line saying where the list is kept
// (components/Wishlist/WishlistNote: the account or this device), then the saved products (./WishlistGrid, client — the list is in the browser). Not indexed.
import type { Metadata } from 'next'
import { HomeCrumb } from '@/components/HomeCrumb'
import { WishlistNote } from '@/components/Wishlist/WishlistNote'
import React from 'react'

import { WishlistGrid } from './WishlistGrid'

export const metadata: Metadata = { title: 'Обране', robots: { index: false } }

export default function WishlistPage() {
  return (
    <>
      <section className="bg-secondary" data-section="wishlist-header">
        <div className="container py-10 md:py-16">
          <nav aria-label="Хлібні крихти" className="text-sm text-muted-foreground">
            <ol className="flex flex-wrap items-center gap-1.5">
              <li className="flex">
                <HomeCrumb className="hover:text-heading" />
              </li>
              <li aria-hidden>/</li>
              <li aria-current="page" className="text-heading">
                Обране
              </li>
            </ol>
          </nav>
          <h1 className="mt-4 text-4xl leading-[1.1] md:text-5xl">Обране</h1>
          <WishlistNote className="mt-4 min-h-[5.25rem] text-lg text-muted-foreground md:min-h-0" />
        </div>
      </section>
      <div className="container py-12 md:py-20" data-section="wishlist">
        <WishlistGrid />
      </div>
    </>
  )
}
