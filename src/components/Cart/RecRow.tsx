// One recommended product as a small row (56 px photo, outlined «+»: smaller and quieter than the order's own lines) of the cart drawer's «Додати до замовлення?» list on desktops (./CartUpsell):
// photo, title, price (an automatic discount crossed out) and «+» — adds a simple product to the cart (the drawer shows
// the new line), a product with variants goes to its page; both show a «У кошик» / «Обрати варіант» hint on hover.
// The new line shows «Додано» (./cartDrawer markAddedLine). Uses the ecommerce plugin's useCart, next/image, formatUAH, lib/toast.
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

import { markAddedLine } from './cartDrawer'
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
      markAddedLine({ productId: product.id })
      await addItem({ product: product.id })
    } catch {
      toast.error('Не вдалося додати товар. Спробуйте ще раз.')
    } finally {
      setAdding(false)
    }
  }

  return (
    <li className="flex items-center gap-3 rounded-[10px] px-2 py-1.5 transition-colors hover:bg-muted/60">
      <Link
        aria-hidden
        className="relative size-14 shrink-0 overflow-hidden rounded-lg bg-secondary"
        href={href}
        tabIndex={-1}
      >
        {media?.url && <Image alt="" className="object-cover" fill sizes="56px" src={media.url} />}
      </Link>
      <div className="min-w-0 flex-1">
        <Link
          className="line-clamp-2 text-[13px] leading-snug font-medium text-balance text-heading hover:text-primary"
          href={href}
        >
          {product.title}
        </Link>
        <p className="mt-0.5 text-[13px] font-semibold text-heading tabular-nums">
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
        <Link
          aria-label={`Обрати варіант: ${product.title}`}
          className="cart-hint grid size-8 shrink-0 place-items-center rounded-full border border-border bg-card text-heading transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground"
          data-hint="Обрати варіант"
          href={href}
        >
          <Plus className="size-4" />
        </Link>
      ) : (
        <button
          aria-label={`Додати в кошик: ${product.title}`}
          className={cn(
            'cart-hint grid size-8 shrink-0 place-items-center rounded-full border border-border bg-card text-heading transition-colors hover:border-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-60',
          )}
          data-hint="У кошик"
          disabled={adding || isLoading}
          onClick={add}
          type="button"
        >
          <Plus className={cn('size-4 transition-transform', adding && 'rotate-90')} />
        </button>
      )}
    </li>
  )
}
