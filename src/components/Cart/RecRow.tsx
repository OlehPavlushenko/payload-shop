// One recommended product as a compact row of the cart drawer's «Вам також сподобається» list on desktops (./CartUpsell):
// photo, title, price (an automatic discount crossed out) and «+» — adds a simple product to the cart (the drawer shows
// the new line), a product with variants goes to its page; both show a «У кошик» / «Обрати варіант» hint on hover.
// Uses the ecommerce plugin's useCart, next/image, formatUAH, lib/toast.
'use client'

import type { Media } from '@/payload-types'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Plus } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useState } from 'react'
import { toast } from '@/lib/toast'

import { formatUAH } from '@/lib/currency'
import { promoPrice } from '@/lib/discounts/promoBadges'
import { usePromoBadge } from '@/providers/ShopSettings'
import { cn } from '@/utilities/cn'

import type { useRecommended } from './useCartExtras'

export function RecRow({ product }: { product: ReturnType<typeof useRecommended>[number] }) {
  const { addItem, isLoading } = useCart()
  const [adding, setAdding] = useState(false)
  const img = product.gallery?.[0]?.image
  const media = img && typeof img === 'object' ? (img as Media) : null
  const href = `/products/${product.slug}`
  // The price the card shows: an automatic discount on every unit lowers it (the usual one crossed out)
  const promo = usePromoBadge({ id: product.id, categories: product.categories })
  const base = product.priceInUAH ?? 0
  const promoted = product.enableVariants ? null : promoPrice(promo, base)

  async function add() {
    setAdding(true)
    try {
      await addItem({ product: product.id })
    } catch {
      toast.error('Не вдалося додати товар. Спробуйте ще раз.')
    } finally {
      setAdding(false)
    }
  }

  return (
    <li className="flex items-center gap-4 rounded-[10px] px-2 py-2 transition-colors hover:bg-muted/60">
      <Link className="relative size-20 shrink-0 overflow-hidden rounded-[10px] bg-secondary" href={href} tabIndex={-1}>
        {media?.url && <Image alt="" className="object-cover" fill sizes="80px" src={media.url} />}
      </Link>
      <div className="min-w-0 flex-1">
        <Link className="line-clamp-2 text-sm leading-snug font-medium text-balance text-heading hover:text-primary" href={href}>
          {product.title}
        </Link>
        <p className="mt-0.5 text-sm font-semibold text-heading tabular-nums">
          {product.enableVariants ? 'від ' : ''}
          {promoted != null && promoted < base ? (
            <>
              <span className="text-sale">{formatUAH(promoted)}</span>{' '}
              <s className="text-xs font-normal text-muted-foreground">{formatUAH(base)}</s>
            </>
          ) : (
            formatUAH(base)
          )}
        </p>
      </div>
      {product.enableVariants ? (
        <Link aria-label={`Обрати варіант: ${product.title}`} className="cart-hint grid size-9 shrink-0 place-items-center rounded-full text-heading transition-colors hover:bg-primary hover:text-primary-foreground" data-hint="Обрати варіант" href={href}>
          <Plus className="size-5" />
        </Link>
      ) : (
        <button
          aria-label={`Додати в кошик: ${product.title}`}
          className={cn('cart-hint grid size-9 shrink-0 place-items-center rounded-full text-heading transition-colors hover:bg-primary hover:text-primary-foreground disabled:opacity-60')}
          data-hint="У кошик"
          disabled={adding || isLoading}
          onClick={add}
          type="button"
        >
          <Plus className={cn('size-5 transition-transform', adding && 'rotate-90')} />
        </button>
      )}
    </li>
  )
}
