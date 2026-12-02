// Product card for grids and sliders (shop, home product lists, related products): square photo on a soft
// background with the second photo on hover, a top-left badge — «−N%» on sale (then the price is red with
// the old one crossed out), else «Хіт продажу» (category `hit-products`) — title, price («від …» when
// variants differ) and a round «+» button. The top-right corner stays free (for a wishlist heart). Without variants «+» adds to the cart right away
// (useCart); with variants it opens the product to choose. Out of stock: a label instead of «+».
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Plus } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useState } from 'react'
import { toast } from 'sonner'

import { announceCartAdd } from '@/components/Cart/cartDrawer'
import { PriceTag } from '@/components/product/PriceTag'
import { Stars } from '@/components/reviews/Stars'
import { WishlistButton } from '@/components/Wishlist'
import { discountPercent } from '@/lib/sale'
import type { Category, Media, Product } from '@/payload-types'
import { cn } from '@/utilities/cn'

export const BESTSELLER_CATEGORY = 'hit-products'

export type ProductCardData = Pick<
  Product,
  'id' | 'title' | 'slug' | 'gallery' | 'priceInUAH' | 'enableVariants' | 'inventory' | 'categories'
> &
  // Optional so callers that don't select it still type-check; select it to show sales.
  Partial<Pick<Product, 'compareAtPriceInUAH' | 'ratingAvg' | 'ratingCount'>>

type Props = {
  product: ProductCardData
  /** Pass for the first row so the browser loads those photos first. */
  priority?: boolean
  sizes?: string
  className?: string
}

const media = (m: unknown): Media | null => (m && typeof m === 'object' ? (m as Media) : null)

export function ProductCard({ product, priority, sizes, className }: Props) {
  const { addItem, isLoading } = useCart()
  const [adding, setAdding] = useState(false)

  const images = (product.gallery ?? [])
    .map((g) => media(g.image))
    .filter((m): m is Media => !!m?.url)
  const [first, second] = images
  const href = `/products/${product.slug}`
  const bestseller = (product.categories ?? []).some(
    (c) => typeof c === 'object' && (c as Category).slug === BESTSELLER_CATEGORY,
  )
  const soldOut = !product.enableVariants && (product.inventory ?? 0) <= 0
  const price = product.priceInUAH
  const compareAt = product.enableVariants ? null : product.compareAtPriceInUAH
  const percent = discountPercent(price, compareAt)

  async function quickAdd(e: React.MouseEvent) {
    e.preventDefault()
    setAdding(true)
    try {
      await addItem({ product: product.id })
      announceCartAdd({ productId: product.id, title: product.title, image: first?.url ?? null, price: price ?? 0, quantity: 1 })
    } catch {
      toast.error('Не вдалося додати товар. Спробуйте ще раз.')
    } finally {
      setAdding(false)
    }
  }

  return (
    <article className={cn('group flex flex-col', className)}>
      <div className="relative">
        <WishlistButton
          className="absolute top-3 right-3 z-10"
          product={{ id: product.id, slug: product.slug, title: product.title, image: first?.url ?? undefined }}
        />
        <Link
          aria-label={product.title}
          className="relative block aspect-square overflow-hidden rounded-[var(--radius)] bg-secondary"
          href={href}
        >
          {first && (
            <Image
              alt={first.alt || product.title}
              className={cn(
                'object-cover transition duration-500 group-hover:scale-[1.03]',
                second && 'group-hover:opacity-0',
              )}
              fill
              priority={priority}
              sizes={sizes ?? '(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw'}
              src={first.url!}
            />
          )}
          {second && (
            <Image
              alt=""
              aria-hidden
              className="object-cover opacity-0 transition duration-500 group-hover:scale-[1.03] group-hover:opacity-100"
              fill
              sizes={sizes ?? '(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw'}
              src={second.url!}
            />
          )}
          {percent > 0 ? (
            <span className="absolute top-3 left-3 rounded-[8px] bg-primary px-2 py-1 text-xs font-bold text-primary-foreground shadow-sm">
              −{percent}%
            </span>
          ) : (
            bestseller && (
              <span className="absolute top-3 left-3 rounded-[8px] bg-card px-2 py-1 text-xs font-semibold text-heading shadow-sm">
                Хіт продажу
              </span>
            )
          )}
          {soldOut && (
            <span className="absolute bottom-3 left-3 rounded-[8px] bg-card/90 px-2 py-1 text-xs font-semibold text-muted-foreground">
              Немає в наявності
            </span>
          )}
        </Link>

        {!soldOut &&
          (product.enableVariants ? (
            <Link
              aria-label={`Обрати варіант: ${product.title}`}
              className="absolute right-3 bottom-3 flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-colors hover:bg-primary-hover"
              href={href}
            >
              <Plus className="size-5" />
            </Link>
          ) : (
            <button
              aria-label={`Додати в кошик: ${product.title}`}
              className="absolute right-3 bottom-3 flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-md transition-colors hover:bg-primary-hover disabled:opacity-70"
              disabled={adding || isLoading}
              onClick={quickAdd}
              type="button"
            >
              <Plus className={cn('size-5 transition-transform', adding && 'rotate-90')} />
            </button>
          ))}
      </div>

      <div className="flex flex-col gap-1 pt-3">
        <h3 className="line-clamp-2 font-sans text-[15px] leading-5 font-semibold tracking-normal text-heading">
          <Link className="hover:text-primary" href={href}>
            {product.title}
          </Link>
        </h3>
        <PriceTag
          compareAt={compareAt}
          prefix={product.enableVariants ? 'від' : undefined}
          price={price}
          size="md"
        />
      </div>
    </article>
  )
}
