// Product page buy box: price, option pills, stock line, quantity stepper + «У кошик», and the delivery
// info card; on phones also a sticky bottom bar (name, chosen options, price, «У кошик») that slides in
// while the main button is out of view. Price, stock and button text swap in place, so a variant change
// doesn't move the page. Uses useProductSelection, AddToCart, QuantityStepper, lucide icons, formatUAH.
'use client'

import type { Product } from '@/payload-types'

import { AddToCart, useCartRoom } from '@/components/Cart/AddToCart'
import { formatUAH } from '@/lib/currency'
import { FREE_SHIPPING_THRESHOLD } from '@/lib/shipping'
import { cn } from '@/utilities/cn'
import { ArrowUp, Gift, ShieldCheck, Truck } from 'lucide-react'
import Link from 'next/link'
import React, { useEffect, useRef, useState } from 'react'

import { QuantityStepper } from './QuantityStepper'
import { StockIndicator } from './StockIndicator'
import { useProductSelection } from './useProductSelection'
import { VariantSelector } from './VariantSelector'

export function ProductBuyBox({ product }: { product: Product }) {
  const { price, optionsLabel, selectedVariant } = useProductSelection(product)
  const { room } = useCartRoom(product)
  const [quantity, setQuantity] = useState(1)
  const buyRef = useRef<HTMLDivElement>(null)
  const [buyVisible, setBuyVisible] = useState(true)

  // A new variant starts from 1 again; never ask for more than fits in stock.
  useEffect(() => setQuantity(1), [selectedVariant?.id])
  const max = Math.max(1, room)

  useEffect(() => {
    const el = buyRef.current
    if (!el) return
    const io = new IntersectionObserver(([entry]) => setBuyVisible(entry.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div className="flex flex-col gap-6">
      <p className="h-9 font-heading text-[28px] leading-9 font-semibold tracking-tight text-heading tabular-nums">
        {typeof price === 'number' ? formatUAH(price) : null}
      </p>

      <VariantSelector product={product} />

      <div className="flex flex-col gap-3" ref={buyRef}>
        <StockIndicator product={product} />
        <div className="flex gap-3">
          <QuantityStepper max={max} onChange={setQuantity} value={Math.min(quantity, max)} />
          <AddToCart className="h-12 flex-1" product={product} quantity={quantity} />
        </div>
      </div>

      <ul className="rounded-[var(--radius)] border border-border bg-card px-5">
        <InfoRow icon={<Truck className="size-[18px]" strokeWidth={1.75} />} title="Відправимо за 1 робочий день">
          Нова Пошта, Укрпошта, Meest · 1–3 дні ·{' '}
          <Link className="underline underline-offset-2 hover:text-heading" href="/delivery-and-payment">
            умови
          </Link>
        </InfoRow>
        <InfoRow
          icon={<Gift className="size-[18px]" strokeWidth={1.75} />}
          title={`Безкоштовна доставка від ${formatUAH(FREE_SHIPPING_THRESHOLD)}`}
        >
          Оплата при отриманні або карткою онлайн
        </InfoRow>
        <InfoRow icon={<ShieldCheck className="size-[18px]" strokeWidth={1.75} />} title="Оригінал від CHOICE">
          Офіційний представник ·{' '}
          <Link className="underline underline-offset-2 hover:text-heading" href="/certificates">
            сертифікати якості
          </Link>
        </InfoRow>
      </ul>

      {/* Phone: sticky bar while the main button is off screen. */}
      <div
        aria-hidden={buyVisible}
        className={cn(
          'fixed inset-x-3 bottom-3 z-40 flex items-center gap-3 rounded-full border border-border bg-card py-2 pr-2 pl-2 shadow-[0_8px_30px_rgb(0_0_0/0.14)] transition-[translate,opacity] duration-300 lg:hidden',
          buyVisible ? 'pointer-events-none translate-y-[140%] opacity-0' : 'translate-y-0 opacity-100',
        )}
        inert={buyVisible}
      >
        <button
          aria-label="Нагору"
          className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border text-heading outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          type="button"
        >
          <ArrowUp className="size-4" />
        </button>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-medium text-heading">{product.title}</p>
          {optionsLabel && (
            <p className="truncate text-xs text-muted-foreground">{optionsLabel}</p>
          )}
          <p className="text-sm font-semibold text-heading tabular-nums">
            {typeof price === 'number' ? formatUAH(price) : null}
          </p>
        </div>
        <AddToCart
          className="h-11 shrink-0 rounded-full px-6"
          product={product}
          quantity={quantity}
          size="default"
        />
      </div>
    </div>
  )
}

function InfoRow({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode
  title: string
  children: React.ReactNode
}) {
  return (
    <li className="flex items-center gap-4 border-b border-border py-4 last:border-b-0">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
        {icon}
      </span>
      <span className="text-sm leading-snug">
        <span className="block font-semibold text-heading">{title}</span>
        <span className="text-muted-foreground">{children}</span>
      </span>
    </li>
  )
}
