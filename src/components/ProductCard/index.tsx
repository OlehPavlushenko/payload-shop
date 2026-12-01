// Product card for grids and sliders (shop, home product lists, related products): square photo on a soft
// background with the second photo on hover, a «Хіт продажу» badge (category `hit-products`), title, price
// («від …» when variants differ) and a round «+» button. Without variants «+» adds to the cart right away
// (useCart); with variants it opens the product to choose. Out of stock: a label instead of «+».
'use client'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Plus } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useState } from 'react'
import { toast } from 'sonner'

import { formatUAH } from '@/lib/currency'
import type { Category, Media, Product } from '@/payload-types'
import { cn } from '@/utilities/cn'

export const BESTSELLER_CATEGORY = 'hit-products'

export type ProductCardData = Pick<
  Product,
  'id' | 'title' | 'slug' | 'gallery' | 'priceInUAH' | 'enableVariants' | 'inventory' | 'categories'
>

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

  async function quickAdd(e: React.MouseEvent) {
    e.preventDefault()
    setAdding(true)
    try {
      await addItem({ product: product.id })
      toast.success(`«${product.title}» у кошику.`)
    } catch {
      toast.error('Не вдалося додати товар. Спробуйте ще раз.')
    } finally {
      setAdding(false)
    }
  }

  return (
    <article className={cn('group flex flex-col', className)}>
      <div className="relative">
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
          {bestseller && (
            <span className="absolute top-3 left-3 rounded-[8px] bg-card px-2 py-1 text-xs font-semibold text-heading shadow-sm">
              Хіт продажу
            </span>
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

      <div className="flex min-h-[4.5rem] flex-1 flex-col pt-3">
        <h3 className="line-clamp-2 font-sans text-[15px] leading-snug font-medium tracking-normal text-heading">
          <Link className="hover:text-primary" href={href}>
            {product.title}
          </Link>
        </h3>
        {typeof price === 'number' && (
          <p className="mt-auto text-[15px] font-semibold text-heading">
            {product.enableVariants && (
              <span className="font-normal text-muted-foreground">від </span>
            )}
            {formatUAH(price)}
          </p>
        )}
      </div>
    </article>
  )
}
