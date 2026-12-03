// «Вам також сподобається» inside the cart drawer, like the theme's snippets/cart-upsell: the theme's fixed
// upsell products minus those already in the cart, as product cards with quick add («+») in a slider of
// two columns (2.2 on phones, so the next card peeks out) with arrows; the cards' «+» show «У кошик» / «Обрати
// варіант» on desktop hover; only the heart and «+» stay on the cards (no eye / «Порівняти», ./cart.css). Nothing when
// no products are left.
// Uses useUpsellProducts, ProductCard and ui/carousel (embla).
'use client'

import { ProductCard } from '@/components/ProductCard'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel'
import React from 'react'

import { useUpsellProducts } from './useCartExtras'
import './cart.css'

export function CartUpsell({ inCartIDs }: { inCartIDs: number[] }) {
  const products = useUpsellProducts(inCartIDs)
  if (!products.length) return null

  return (
    <section aria-labelledby="cart-upsell-title" className="cart-upsell py-5">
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
