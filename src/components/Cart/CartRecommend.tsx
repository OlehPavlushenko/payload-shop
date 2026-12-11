// «Рекомендуємо» — a panel standing to the left of the open cart drawer on desktop (≥1024 px), like the old
// BioHarmony store; it slides out from under the drawer once its products are there (cart.css .cart-recs: behind
// the drawer, -z-10 inside the sheet's stacking context; no slide for reduced motion): the first 4 products as compact rows (more only distracts from the order — checkout-review 2026-12-09; the panel is as tall as they are) (photo, title, price and «+»), its own scroll, a «×» that
// hides it for this visit (sessionStorage). Products: the cart products' «Схожі товари», then the bestsellers
// (useRecommended). «+» adds a simple product to the cart (the drawer shows the new line); a product with
// variants goes to its page. Both «+» show a «У кошик» / «Обрати варіант» hint on hover. Rendered inside the
// drawer (so the dialog keeps focus and clicks), absolutely positioned beside it.
// Phones and tablets get the same list as a carousel inside the drawer (./CartUpsell). Products: the shop's picks
// first («Рекомендації → Кошик»). Uses the ecommerce plugin's
// useCart, next/image, formatUAH, sonner, utilities/useBrowser.
'use client'

import type { Media } from '@/payload-types'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Plus, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useState } from 'react'
import { toast } from '@/lib/toast'

import { formatUAH } from '@/lib/currency'
import { promoPrice } from '@/lib/discounts/promoBadges'
import { usePromoBadge } from '@/providers/ShopSettings'
import { cn } from '@/utilities/cn'
import { useMediaQuery, useStored, writeStored } from '@/utilities/useBrowser'

import { useRecommended } from './useCartExtras'

/** sessionStorage key: «×» hid the panel for this visit (then the drawer shows its own carousel: ./CartUpsell) */
export const RECS_HIDDEN_KEY = 'cart-recs-hidden'
const KEY = RECS_HIDDEN_KEY
const SHOWN = 4

export function CartRecommend({ inCartIDs, open }: { inCartIDs: number[]; open: boolean }) {
  // Hidden for this visit after «×» (sessionStorage; kept in memory when the storage is blocked); desktops only
  const hidden = useStored(KEY, 'session') === '1'
  const desktop = useMediaQuery('(min-width: 1024px)')
  const products = useRecommended(inCartIDs, open && desktop && !hidden).slice(0, SHOWN)

  if (hidden || !desktop || !products.length) return null

  const hide = () => writeStored(KEY, '1', 'session')

  return (
    <aside
      aria-labelledby="cart-recs-title"
      className="cart-recs absolute top-0 right-[calc(100%+1rem)] -z-10 max-h-full hidden w-85 flex-col overflow-hidden rounded-2xl bg-background shadow-[0_20px_60px_-20px_rgb(20_40_20/0.45)] lg:flex"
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
