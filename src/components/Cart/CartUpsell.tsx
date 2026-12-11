// «Вам також сподобається» inside the cart drawer, under the lines, like the theme's snippets/cart-upsell: the cart's
// recommendations (useRecommended — the shop's picks, similar products, bestsellers) minus those already in the cart.
// Desktops (≥1024 px): the first 4 as compact rows (./RecRow: photo, title, price, «+») — more only distracts from the
// order (checkout-review 2026-12-09). Phones and tablets: product cards with quick add («+») in a slider of two columns
// (2.2 on phones, so the next card peeks out) with arrows; only the heart and «+» stay on the cards (./cart.css).
// Nothing when no products are left. Uses useRecommended, utilities/useBrowser, ProductCard and ui/carousel (embla).
'use client'

import { ProductCard } from '@/themes/active/ProductCard'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel'
import React from 'react'

import { useMediaQuery } from '@/utilities/useBrowser'

import { RecRow } from './RecRow'
import { useRecommended } from './useCartExtras'
import './cart.css'

const ROWS = 4
const heading = 'font-sans text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase'

export function CartUpsell({ inCartIDs, open }: { inCartIDs: number[]; open: boolean }) {
  const desktop = useMediaQuery('(min-width: 1024px)')
  const products = useRecommended(inCartIDs, open)
  if (!products.length) return null

  if (desktop)
    return (
      <section aria-labelledby="cart-upsell-title" className="border-t border-border pt-4 pb-3">
        <h2 className={`${heading} mb-1.5`} id="cart-upsell-title">
          Вам також сподобається
        </h2>
        <ul className="-mx-2">
          {products.slice(0, ROWS).map((p) => (
            <RecRow key={p.id} product={p} />
          ))}
        </ul>
      </section>
    )

  return (
    <section aria-labelledby="cart-upsell-title" className="cart-upsell border-t border-border pt-5 pb-3">
      <Carousel opts={{ align: 'start', slidesToScroll: 'auto' }}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className={heading} id="cart-upsell-title">
            Вам також сподобається
          </h2>
          {products.length > 2 && (
            <div className="flex gap-1.5">
              <CarouselPrevious className="static size-8 translate-y-0" />
              <CarouselNext className="static size-8 translate-y-0" />
            </div>
          )}
        </div>
        <CarouselContent className="-ml-3">
          {products.map((product) => (
            <CarouselItem className="basis-[45%] pl-3 sm:basis-1/2" key={product.id}>
              <ProductCard product={product} sizes="(min-width: 640px) 190px, 45vw" />
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
    </section>
  )
}
