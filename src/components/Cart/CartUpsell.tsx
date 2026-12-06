// «Вам також сподобається» inside the cart drawer on phones and tablets, and on desktops once the side panel was hidden
// (otherwise desktops show the same list beside the drawer: ./CartRecommend), like the theme's snippets/cart-upsell: the cart's recommendations (useRecommended — the shop's
// picks, similar products, bestsellers) minus those already in the cart, as product cards with quick add («+») in a slider of
// two columns (2.2 on phones, so the next card peeks out) with arrows; the cards' «+» show «У кошик» / «Обрати
// варіант» on desktop hover; only the heart and «+» stay on the cards (no eye / «Порівняти», ./cart.css). Nothing when
// no products are left.
// Uses useRecommended, utilities/useBrowser, ProductCard and ui/carousel (embla).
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

import { useMediaQuery, useStored } from '@/utilities/useBrowser'

import { RECS_HIDDEN_KEY } from './CartRecommend'
import { useRecommended } from './useCartExtras'
import './cart.css'

export function CartUpsell({ inCartIDs, open }: { inCartIDs: number[]; open: boolean }) {
  // Desktops have the side panel; once the buyer hid it («×»), the list comes back here, inside the drawer
  const desktop = useMediaQuery('(min-width: 1024px)')
  const hidden = useStored(RECS_HIDDEN_KEY, 'session') === '1'
  const panel = desktop && !hidden
  const products = useRecommended(inCartIDs, open && !panel)
  if (panel || !products.length) return null

  return (
    <section aria-labelledby="cart-upsell-title" className="cart-upsell border-t border-border py-5">
      <Carousel opts={{ align: 'start', slidesToScroll: 'auto' }}>
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2
            className="font-sans text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase"
            id="cart-upsell-title"
          >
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
