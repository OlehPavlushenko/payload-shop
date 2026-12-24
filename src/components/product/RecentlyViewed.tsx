// «Ви переглядали» (the theme's sections/recently-viewed): remembers each opened product in localStorage
// (newest first, up to 12 ids) and shows the last ones as a slider of ProductCard, the current product left
// out. Cards are fetched from the Payload REST API after mount; the section stays empty (zero height) until
// they arrive and stays hidden when there are none. It sits below «Вам також сподобається», below the
// fold, so its arrival doesn't move what the shopper is looking at. Uses ProductCard and ui/carousel.
'use client'

import type { Product } from '@/payload-types'

import { ProductCard } from '@/themes/active/ProductCard'
import { type ProductCardData } from '@/components/ProductCard'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel'
import { cn } from '@/utilities/cn'
import React, { useEffect, useState } from 'react'

const KEY = 'recently-viewed'
const KEEP = 12
const SHOW = 8

function readIDs(): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(raw) ? raw.filter((x): x is number => typeof x === 'number') : []
  } catch {
    return []
  }
}

export function RecentlyViewed({ productID }: { productID: number }) {
  const [products, setProducts] = useState<ProductCardData[]>([])

  useEffect(() => {
    const before = readIDs().filter((id) => id !== productID)
    try {
      localStorage.setItem(KEY, JSON.stringify([productID, ...before].slice(0, KEEP)))
    } catch {
      // Private mode or storage full: just don't remember.
    }
    const ids = before.slice(0, SHOW)
    if (!ids.length) return

    const params = new URLSearchParams({
      depth: '1',
      limit: String(ids.length),
      pagination: 'false',
    })
    ids.forEach((id, i) => params.append(`where[id][in][${i}]`, String(id)))
    for (const f of [
      'title',
      'slug',
      'gallery',
      'priceInUAH',
      'compareAtPriceInUAH',
      'enableVariants',
      'inventory',
      'categories',
    ])
      params.set(`select[${f}]`, 'true')

    const controller = new AbortController()
    fetch(`/api/products?${params}`, { credentials: 'include', signal: controller.signal })
      .then((r) => (r.ok ? r.json() : { docs: [] }))
      .then(({ docs }: { docs: Product[] }) => {
        // Keep the viewing order (newest first); deleted or unpublished products drop out.
        const byID = new Map(docs.map((d) => [d.id, d]))
        setProducts(ids.map((id) => byID.get(id)).filter((p): p is Product => !!p))
      })
      .catch(() => {})
    return () => controller.abort()
  }, [productID])

  if (!products.length) return null

  return (
    <section aria-labelledby="recent-title" className="container pb-12 md:pb-16">
      <Carousel opts={{ align: 'start', slidesToScroll: 'auto' }} role="group">
        <div className="mb-6 flex items-end justify-between gap-4">
          <h2 className="text-2xl md:text-3xl" id="recent-title">
            Ви переглядали
          </h2>
          {/* Arrows only when the cards overflow the row (3 on tablets, 4 / 5 on desktops) */}
          <div
            className={cn(
              'hidden gap-2',
              products.length > 5
                ? 'md:flex'
                : products.length > 4
                  ? 'md:flex xl:hidden'
                  : products.length > 3 && 'md:flex lg:hidden',
            )}
          >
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
