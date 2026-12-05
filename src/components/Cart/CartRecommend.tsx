// «Рекомендуємо» — a panel standing to the left of the open cart drawer on desktop (≥1024 px), like the old
// BioHarmony store; it slides out from under the drawer once its products are there (cart.css .cart-recs: behind
// the drawer, -z-10 inside the sheet's stacking context; no slide for reduced motion): up to 10 products as compact rows (photo, title, price and «+»), its own scroll, a «×» that
// hides it for this visit (sessionStorage). Products: the cart products' «Схожі товари», then the bestsellers
// (useRecommended). «+» adds a simple product to the cart (the drawer shows the new line); a product with
// variants goes to its page. Both «+» show a «У кошик» / «Обрати варіант» hint on hover. Rendered inside the
// drawer (so the dialog keeps focus and clicks), absolutely positioned beside it.
// Phones and tablets (CartRecommendSheet): a «Рекомендуємо · N» row at the top of the drawer's footer; a tap slides
// a sheet up from the drawer's bottom to 60 % of its height (same rows, a handle, «×», a dimmed backdrop that closes
// it). It never opens by itself: it would cover the lines and «Оформити замовлення». Uses the ecommerce plugin's
// useCart, next/image, formatUAH, sonner, utilities/useBrowser.
'use client'

import type { Media } from '@/payload-types'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { ChevronUp, Plus, Sparkles, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useState } from 'react'
import { toast } from 'sonner'

import { formatUAH } from '@/lib/currency'
import { promoPrice } from '@/lib/discounts/promoBadges'
import { usePromoBadge } from '@/providers/ShopSettings'
import { cn } from '@/utilities/cn'
import { useMediaQuery, useStored, writeStored } from '@/utilities/useBrowser'

import { useRecommended } from './useCartExtras'

const KEY = 'cart-recs-hidden'

export function CartRecommend({ inCartIDs, open }: { inCartIDs: number[]; open: boolean }) {
  // Hidden for this visit after «×» (sessionStorage; kept in memory when the storage is blocked); desktops only
  const hidden = useStored(KEY, 'session') === '1'
  const desktop = useMediaQuery('(min-width: 1024px)')
  const products = useRecommended(inCartIDs, open && desktop && !hidden)

  if (hidden || !desktop || !products.length) return null

  const hide = () => writeStored(KEY, '1', 'session')

  return (
    <aside
      aria-labelledby="cart-recs-title"
      className="cart-recs absolute top-0 right-[calc(100%+1rem)] bottom-0 -z-10 hidden w-[340px] flex-col overflow-hidden rounded-2xl bg-background shadow-[0_20px_60px_-20px_rgb(20_40_20/0.45)] lg:flex"
    >
      <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-3">
        <h2 className="font-sans text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase" id="cart-recs-title">
          Рекомендуємо
        </h2>
        <button
          aria-label="Сховати рекомендації"
          className="grid size-8 place-items-center rounded-full text-heading transition-colors hover:bg-muted"
          onClick={hide}
          type="button"
        >
          <X className="size-4" />
        </button>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {products.map((p) => (
          <Row key={p.id} product={p} />
        ))}
      </ul>
    </aside>
  )
}

/** Phones and tablets (< 1024 px): the trigger row in the drawer's footer and the bottom sheet. The sheet is
 *  positioned against the drawer's panel (its nearest positioned ancestor). */
export function CartRecommendSheet({ inCartIDs, open }: { inCartIDs: number[]; open: boolean }) {
  const phone = useMediaQuery('(max-width: 1023.98px)')
  const products = useRecommended(inCartIDs, open && phone)
  const [shown, setShown] = useState(false)
  if (!open && shown) setShown(false)
  if (!phone || !products.length) return null

  return (
    <>
      <button
        aria-controls="cart-recs-sheet"
        aria-expanded={shown}
        className="-mx-5 -mt-2 mb-1 flex w-[calc(100%+2.5rem)] items-center gap-2 border-b border-border px-5 py-2.5 text-left text-sm font-semibold text-heading transition-colors hover:bg-background/60"
        onClick={() => setShown(true)}
        type="button"
      >
        <Sparkles aria-hidden className="size-4 text-primary" />
        Рекомендуємо до замовлення
        <span className="font-normal text-muted-foreground tabular-nums">· {products.length}</span>
        <ChevronUp aria-hidden className="ml-auto size-4 text-muted-foreground" />
      </button>
      {/* Backdrop over the drawer and the sheet itself; kept mounted so both slide / fade both ways */}
      <div
        aria-hidden
        className={cn(
          'absolute inset-0 z-20 bg-heading/35 transition-opacity duration-300 motion-reduce:transition-none',
          shown ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
        onClick={() => setShown(false)}
      />
      <aside
        aria-hidden={!shown}
        aria-labelledby="cart-recs-sheet-title"
        className={cn(
          'absolute inset-x-0 bottom-0 z-30 flex h-[60%] flex-col rounded-t-2xl bg-background shadow-[0_-12px_40px_-16px_rgb(20_40_20/0.45)] transition-[transform,visibility] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
          shown ? 'visible translate-y-0' : 'invisible translate-y-full',
        )}
        id="cart-recs-sheet"
        inert={!shown}
      >
        <span aria-hidden className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border" />
        <div className="flex items-center justify-between gap-3 px-5 pt-2 pb-2">
          <h2 className="font-sans text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase" id="cart-recs-sheet-title">
            Рекомендуємо
          </h2>
          <button
            aria-label="Закрити рекомендації"
            className="grid size-9 place-items-center rounded-full text-heading transition-colors hover:bg-muted"
            onClick={() => setShown(false)}
            type="button"
          >
            <X className="size-4" />
          </button>
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-4">
          {products.map((p) => (
            <Row key={p.id} product={p} />
          ))}
        </ul>
      </aside>
    </>
  )
}

function Row({ product }: { product: ReturnType<typeof useRecommended>[number] }) {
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
    <li className="flex items-center gap-3 rounded-[10px] px-2 py-2 transition-colors hover:bg-muted/60">
      <Link className="relative size-16 shrink-0 overflow-hidden rounded-[10px] bg-secondary" href={href} tabIndex={-1}>
        {media?.url && <Image alt="" className="object-cover" fill sizes="64px" src={media.url} />}
      </Link>
      <div className="min-w-0 flex-1">
        <Link className="line-clamp-2 text-sm leading-snug font-medium text-heading hover:text-primary" href={href}>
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
