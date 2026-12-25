// «Для вас» row (browser part of blocks/ForYou): first the server's «Новинки»; after mount, when this browser has a
// history — viewed products (localStorage `recently-viewed`, components/product/RecentlyViewed) or saved ones
// (`bh-wishlist`) — it asks /next/for-you (the cart's products left out) and swaps the heading and the cards in the
// same place with a short fade (topped up to the same count; the row keeps its height, so nothing below moves). Nothing is sent anywhere else.
// Uses ../shared/SliderSection, ProductCard and the cart from plugin-ecommerce.
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import React, { useEffect, useRef, useState } from 'react'

import { type ProductCardData } from '@/components/ProductCard'
import { ProductCard } from '@/themes/active/ProductCard'
import { cn } from '@/utilities/cn'

import { SliderSection } from '../shared/SliderSection'

type Texts = { eyebrow: string; heading: string }
const CARD_SIZES = '(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 45vw'
// Fewer than this and the personal row isn't worth replacing the new arrivals
const MIN = 4

function storedIds(key: string, pick: (x: unknown) => unknown = (x) => x): number[] {
  try {
    const raw = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(raw)
      ? raw
          .map(pick)
          .filter((x): x is number => typeof x === 'number')
          .slice(0, 12)
      : []
  } catch {
    return []
  }
}

export function ForYouRow({
  fallback,
  personal,
  start,
}: {
  fallback: ProductCardData[]
  personal: Texts
  start: Texts
}) {
  const [mine, setMine] = useState<ProductCardData[] | null>(null)
  const [shown, setShown] = useState(true)
  // While swapping, the row keeps at least its old height (names may wrap differently), so nothing below moves up
  const box = useRef<HTMLDivElement>(null)
  const [minHeight, setMinHeight] = useState<number | undefined>()
  // Another screen width (a turned phone) has another height: the old one would leave an empty strip under the row
  useEffect(() => {
    if (minHeight === undefined) return
    const width = window.innerWidth
    const free = () => {
      if (window.innerWidth !== width) setMinHeight(undefined)
    }
    window.addEventListener('resize', free)
    return () => window.removeEventListener('resize', free)
  }, [minHeight])
  const { cart } = useCart()
  // The cart's product ids, as a stable string for the effect
  const inCart = (cart?.items ?? [])
    .map((i) => (typeof i.product === 'object' ? i.product?.id : i.product))
    .filter(Boolean)
    .join(',')

  useEffect(() => {
    const viewed = storedIds('recently-viewed')
    const saved = storedIds('bh-wishlist', (x) =>
      x && typeof x === 'object' ? (x as { id?: unknown }).id : undefined,
    )
    if (!viewed.length && !saved.length) return
    const controller = new AbortController()
    const q = new URLSearchParams({ v: viewed.join(','), w: saved.join(','), s: inCart })
    fetch(`/next/for-you?${q}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : { products: [] }))
      .then(({ products }: { products: ProductCardData[] }) => {
        if (products.length < MIN) return
        // Fade out, swap (topped up to the same count with new arrivals not picked), fade in once the new row is drawn
        setMinHeight(box.current?.offsetHeight)
        setShown(false)
        window.setTimeout(() => {
          const ids = new Set(products.map((p) => p.id))
          setMine(
            [...products, ...fallback.filter((p) => !ids.has(p.id))].slice(0, fallback.length),
          )
          requestAnimationFrame(() => requestAnimationFrame(() => setShown(true)))
        }, 200)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [inCart, fallback])

  const texts = mine ? personal : start
  const products = mine ?? fallback
  return (
    <div
      className={cn(
        'transition-opacity duration-200 motion-reduce:transition-none',
        shown ? 'opacity-100' : 'opacity-0',
      )}
      ref={box}
      style={{ minHeight }}
    >
      <SliderSection
        eyebrow={texts.eyebrow}
        heading={texts.heading}
        key={mine ? 'mine' : 'new'}
        label={texts.heading}
      >
        {products.map((p) => (
          <ProductCard key={p.id} priority={false} product={p} sizes={CARD_SIZES} />
        ))}
      </SliderSection>
    </div>
  )
}
