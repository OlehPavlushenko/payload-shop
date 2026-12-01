// /wishlist («Обране»): a light-green band with breadcrumbs, the h1 and a line saying the list lives on this
// device, then the saved products (./WishlistGrid, client — the list is in the browser). Not indexed.
import type { Metadata } from 'next'
import Link from 'next/link'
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
              <li>
                <Link className="hover:text-heading" href="/">
                  Головна
                </Link>
              </li>
              <li aria-hidden>/</li>
              <li aria-current="page" className="text-heading">
                Обране
              </li>
            </ol>
          </nav>
          <h1 className="mt-4 text-4xl leading-[1.1] md:text-5xl">Обране</h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Товари, які ви зберегли. Список зберігається на цьому пристрої.
          </p>
        </div>
      </section>
      <div className="container py-12 md:py-20" data-section="wishlist">
        <WishlistGrid />
      </div>
    </>
  )
}
