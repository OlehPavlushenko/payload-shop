// «Рекомендуємо» — a panel standing to the left of the open cart drawer on desktop (≥1024 px), like the old
// BioHarmony store: up to 10 products as compact rows (photo, title, price and «+»), its own scroll, a «×» that
// hides it for this visit (sessionStorage). Products: the cart products' «Схожі товари», then the bestsellers
// (useRecommended). «+» adds a simple product to the cart (the drawer shows the new line); a product with
// variants goes to its page. Both «+» show a «У кошик» / «Обрати варіант» hint on hover. Rendered inside the
// drawer (so the dialog keeps focus and clicks), absolutely positioned beside it. Uses the ecommerce plugin's
// useCart, next/image, formatUAH, sonner.
'use client'

import type { Media } from '@/payload-types'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Plus, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { formatUAH } from '@/lib/currency'
import { cn } from '@/utilities/cn'

import { useRecommended } from './useCartExtras'

const KEY = 'cart-recs-hidden'

export function CartRecommend({ inCartIDs, open }: { inCartIDs: number[]; open: boolean }) {
  const [hidden, setHidden] = useState(true)
  const [desktop, setDesktop] = useState(false)
  useEffect(() => {
    try {
      setHidden(sessionStorage.getItem(KEY) === '1')
    } catch {
      setHidden(false)
    }
    const mq = window.matchMedia('(min-width: 1024px)')
    const on = () => setDesktop(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  const products = useRecommended(inCartIDs, open && desktop && !hidden)

  if (hidden || !desktop || !products.length) return null

  const hide = () => {
    setHidden(true)
    try {
      sessionStorage.setItem(KEY, '1')
    } catch {
      // storage blocked: hidden until the page reloads
    }
  }

  return (
    <aside
      aria-labelledby="cart-recs-title"
      className="absolute top-0 right-[calc(100%+1rem)] bottom-0 hidden w-[340px] flex-col overflow-hidden rounded-2xl bg-background shadow-[0_20px_60px_-20px_rgb(20_40_20/0.45)] lg:flex"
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
          {formatUAH(product.priceInUAH ?? 0)}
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
