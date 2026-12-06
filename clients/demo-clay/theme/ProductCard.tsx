// «Демо: Теракота»'s product card (replaces the «ProductCard» slot, src/themes/slots.json): a framed card with the
// photo on a tinted field, the status as a text label over the title, the title and price centred and a full-width
// «У кошик» button under them that turns into «− N +» once the product is in the cart. Everything it knows and
// does comes from the shared hook (components/ProductCard/useProductCard), so cart, stock, sale and badge rules
// stay the core's. Same props as the default card.
'use client'

import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

import type { ProductCardData } from '@/components/ProductCard/useProductCard'
import { useProductCard } from '@/components/ProductCard/useProductCard'
import { PriceTag } from '@/components/product/PriceTag'
import { WishlistButton } from '@/components/Wishlist'
import { cn } from '@/utilities/cn'

type Props = { product: ProductCardData; priority?: boolean; sizes?: string; className?: string; feature?: boolean }

export function ProductCard({ product, priority, sizes, className, feature }: Props) {
  const c = useProductCard(product)
  const button = 'flex h-10 w-full items-center justify-center rounded-[var(--radius)] text-sm font-semibold transition-colors'
  return (
    <article className={cn('flex flex-col rounded-[var(--radius)] border border-border bg-card p-2.5 md:p-3', feature && 'h-full', className)}>
      <div className="relative">
        <WishlistButton className="absolute top-2 right-2 z-10" product={{ id: product.id, slug: product.slug, title: product.title, image: c.first?.url ?? undefined }} />
        <Link aria-label={product.title} className="relative block aspect-square overflow-hidden rounded-[calc(var(--radius)*0.75)] bg-secondary" href={c.href}>
          {c.first && (
            <Image
              alt={c.first.alt || product.title}
              className={cn('object-contain p-3 transition-transform duration-500 hover:scale-[1.04]', c.soldOut && 'opacity-50')}
              fill
              priority={priority}
              sizes={sizes ?? '(min-width: 1280px) 22vw, (min-width: 768px) 30vw, 50vw'}
              src={c.first.url!}
            />
          )}
        </Link>
      </div>
      <div className="flex flex-1 flex-col items-center gap-1 pt-3 text-center">
        {/* The status as a small caps label (sale in the sale colour); a reserved line so cards stay level */}
        <p className={cn('h-4 text-[11px] leading-4 font-semibold tracking-[0.08em] uppercase', c.status?.kind === 'sale' || c.promo ? 'text-sale' : 'text-primary')}>
          {c.status?.label ?? c.promo?.short ?? ''}
        </p>
        <h3 className="line-clamp-2 min-h-10 font-sans text-sm leading-5 font-medium tracking-normal text-heading">
          <Link className="hover:text-primary" href={c.href}>
            {product.title}
          </Link>
        </h3>
        <PriceTag compareAt={c.shownCompareAt} prefix={product.enableVariants ? 'від' : undefined} price={c.shownPrice} size="md" />
        <div className="mt-auto w-full pt-2">
          {c.soldOut ? (
            <p className={cn(button, 'bg-muted text-muted-foreground')}>Немає в наявності</p>
          ) : product.enableVariants ? (
            <Link className={cn(button, 'border border-primary text-primary hover:bg-primary hover:text-primary-foreground')} href={c.href}>
              {c.variantsInCart ? `У кошику: ${c.variantsInCart} — ще` : 'Обрати варіант'}
            </Link>
          ) : c.inCart ? (
            <div className={cn(button, 'justify-between bg-primary px-1 text-primary-foreground')}>
              <button aria-label={`Зменшити: ${product.title}`} className="grid size-8 place-items-center rounded-full hover:bg-white/15" disabled={c.busy} onClick={c.inCart.dec} type="button">
                −
              </button>
              <span aria-live="polite" className="tabular-nums">
                У кошику: {c.inCart.quantity}
              </span>
              <button aria-label={`Збільшити: ${product.title}`} className="grid size-8 place-items-center rounded-full hover:bg-white/15 disabled:opacity-50" disabled={c.busy || !c.inCart.canAdd} onClick={c.inCart.inc} type="button">
                +
              </button>
            </div>
          ) : (
            <button className={cn(button, 'border border-primary text-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-60')} disabled={c.adding || c.busy} onClick={c.quickAdd} type="button">
              {c.adding ? 'Додаємо…' : 'У кошик'}
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
