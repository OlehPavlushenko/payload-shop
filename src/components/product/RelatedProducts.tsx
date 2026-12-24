// «Вам також сподобається» (related products) on the product page: a swipeable row of ProductCard with arrow buttons on wider screens.
// Uses the embla carousel (ui/carousel) and ProductCard.
'use client'

import { ProductCard } from '@/themes/active/ProductCard'
import { type ProductCardData } from '@/components/ProductCard'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel'
import React from 'react'

export function RelatedProducts({ products }: { products: ProductCardData[] }) {
  if (!products.length) return null

  return (
    <section aria-labelledby="related-title" className="container py-12 md:py-16">
      <Carousel opts={{ align: 'start', slidesToScroll: 'auto' }} role="group">
        <div className="mb-6 flex items-end justify-between gap-4">
          <h2 className="text-2xl md:text-3xl" id="related-title">
            Вам також сподобається
          </h2>
          <div className="hidden gap-2 md:flex">
            <CarouselPrevious className="static size-10 translate-y-0" />
            <CarouselNext className="static size-10 translate-y-0" />
          </div>
        </div>
        <CarouselContent>
          {products.map((product) => (
            <CarouselItem
              className="basis-[56%] sm:basis-1/3 lg:basis-1/4 xl:basis-1/5"
              key={product.id}
            >
              <ProductCard
                product={product}
                sizes="(min-width: 1280px) 20vw, (min-width: 1024px) 25vw, 46vw"
              />
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>
    </section>
  )
}
