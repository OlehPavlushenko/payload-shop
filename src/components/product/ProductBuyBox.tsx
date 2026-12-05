// Product page buy box: price (with the old price and «−N%» on sale), the automatic discount on this product under
// it («−10% на Biox до неділі», usePromoBadge; a discount that lowers every unit also lowers the shown price —
// promoPrice — with the usual price crossed out, as the cart will count it), one quiet muted line with «Оплата
// частинами» (Installments) and «+N бонусів» (BonusLine), option pills, «Більше — вигідніше» tiles
// (QuantityBreaks: they set the quantity), stock line, quantity + «У кошик» + the wishlist heart, «Отримаєте
// завтра…» (DeliveryEstimate) or, out of stock, «Повідомити в Telegram» (WatchTelegram), then quiet links
// «Порівняти» (CompareButton) and «Стежити за ціною», and a compact delivery info card (plain icons, no circles;
// its free-delivery line counts the cart: «Ще N ₴ до безкоштовної доставки», «З цим товаром — доставка безкоштовна»);
// plus the theme's floating «pill» buy bar (sticky_style
// pill: back-up arrow, photo, name, chosen options, price, «У кошик») that slides in at the bottom while
// the main button is out of view, on phones and desktop. Price, stock and button text swap in place, so a
// variant change doesn't move the page. Uses useProductSelection, AddToCart, QuantityStepper, PriceTag,
// next/image, lucide icons, formatUAH.
'use client'

import type { Product } from '@/payload-types'

import { useCart } from '@payloadcms/plugin-ecommerce/client/react'

import { AddToCart, useCartRoom } from '@/components/Cart/AddToCart'
import { WishlistButton } from '@/components/Wishlist'
import { CompareButton } from '@/components/compare/CompareButton'
import { formatUAH } from '@/lib/currency'
import { tiersFor } from '@/lib/quantityBreaks'
import { useFreeShipping, usePromoBadge, useShopVolume } from '@/providers/ShopSettings'
import { promoPrice } from '@/lib/discounts/promoBadges'
import { lineImage } from '@/components/Cart/lines'
import { cn } from '@/utilities/cn'
import { ArrowUp, Gift, ShieldCheck, Tag, Truck } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useEffect, useRef, useState } from 'react'

import { DeliveryEstimate } from './DeliveryEstimate'
import { WatchTelegram } from './WatchTelegram'
import { Installments } from './Installments'
import { PriceTag } from './PriceTag'
import { QuantityBreaks } from './QuantityBreaks'
import { QuantityStepper } from './QuantityStepper'
import { StockIndicator } from './StockIndicator'
import { useProductSelection } from './useProductSelection'
import { track } from '@/lib/analytics'
import { VariantSelector } from './VariantSelector'
import { BonusLine } from './BonusLine'
import { InCartLine } from './InCartLine'

export function ProductBuyBox({ product }: { product: Product }) {
  const { price, compareAt, optionsLabel, selectedVariant } = useProductSelection(product)
  const firstImage = product.gallery?.find((g) => typeof g.image === 'object' && g.image?.url)?.image
  const thumb = typeof firstImage === 'object' ? firstImage : undefined
  const { room, inventory } = useCartRoom(product)
  const freeFrom = useFreeShipping()
  const breaks = tiersFor(product, useShopVolume())
  const promo = usePromoBadge({ id: product.id, categories: product.categories, onSale: !!compareAt && compareAt > (price ?? 0) })
  // The price the cart will count (an automatic −10% etc.), the usual one crossed out
  const promoted = promoPrice(promo, price)
  const shown = promoted ?? price
  const crossed = promoted ? (compareAt && compareAt > (price ?? 0) ? compareAt : price) : compareAt
  // The pill bar's photo follows the chosen variant
  const barImage = lineImage(product, selectedVariant ?? null) ?? thumb
  const [quantity, setQuantity] = useState(1)
  // The free-delivery line counts what is already in the cart (and this product at the chosen quantity)
  const { cart } = useCart()
  const inCartSum = cart?.subtotal ?? 0
  const freeLine = !freeFrom
    ? 'Доставка за тарифами перевізника'
    : inCartSum >= freeFrom
      ? 'Доставка вже безкоштовна'
      : inCartSum > 0 && inCartSum + (shown ?? 0) * quantity >= freeFrom
        ? 'З цим товаром — доставка безкоштовна'
        : inCartSum > 0
          ? `Ще ${formatUAH(freeFrom - inCartSum)} до безкоштовної доставки`
          : `Безкоштовна доставка від ${formatUAH(freeFrom)}`
  const buyRef = useRef<HTMLDivElement>(null)
  const [buyVisible, setBuyVisible] = useState(true)

  // A new variant starts from 1 again; never ask for more than fits in stock.
  const variantId = selectedVariant?.id
  const [quantityFor, setQuantityFor] = useState(variantId)
  if (quantityFor !== variantId) {
    setQuantityFor(variantId)
    setQuantity(1)
  }
  const max = Math.max(1, room)

  useEffect(() => track('view', product.id), [product.id])

  useEffect(() => {
    const el = buyRef.current
    if (!el) return
    const io = new IntersectionObserver(([entry]) => setBuyVisible(entry.isIntersecting))
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <div className="flex min-h-9 flex-wrap items-center gap-x-4 gap-y-1">
          <PriceTag badge compareAt={crossed} price={shown} size="lg" />
        </div>
        {promo && (
          <p className="flex items-center gap-2 text-sm font-semibold text-sale">
            <Tag aria-hidden className="size-4" />
            {promo.text}
          </p>
        )}
        {/* One quiet line: pay in parts · bonuses (each hides itself when off; the line then takes no room) */}
        <div className="flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1 empty:hidden sm:gap-x-4">
          <Installments price={shown} />
          <BonusLine price={shown} />
        </div>
      </div>

      <VariantSelector product={product} />

      <QuantityBreaks
        max={max}
        onChange={setQuantity}
        popular={breaks.popular}
        price={price ?? 0}
        promoted={promoted}
        quantity={Math.min(quantity, max)}
        tiers={breaks.tiers}
      />

      <div className="flex flex-col gap-3" ref={buyRef}>
        <StockIndicator product={product} />
        <div className="flex gap-3">
          <QuantityStepper max={max} onChange={setQuantity} value={Math.min(quantity, max)} />
          <AddToCart className="h-12 min-w-0 flex-1" product={product} quantity={quantity} />
          <WishlistButton
            className="size-12 shrink-0"
            product={{ id: product.id, slug: product.slug, title: product.title, image: thumb?.url ?? undefined }}
            variant="outline"
          />
        </div>
        <InCartLine product={product} />
        {/* Out of stock: wait for it in Telegram; otherwise the delivery date */}
        {room === 0 && inventory === 0 ? <WatchTelegram kind="stock" productId={product.id} /> : <DeliveryEstimate />}
        {/* Quiet extras: compare and the price watch */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <CompareButton
            product={{ id: product.id, slug: product.slug ?? '', title: product.title, image: thumb?.url ?? null }}
            variant="text"
          />
          <WatchTelegram kind="price" productId={product.id} />
        </div>
      </div>

      <ul className="rounded-[var(--radius)] border border-border bg-card px-4">
        <InfoRow icon={<Truck className="size-[18px]" strokeWidth={1.75} />} title="Відправимо за 1 робочий день">
          Нова Пошта, Укрпошта, Meest · 1–3 дні ·{' '}
          <Link className="underline underline-offset-2 hover:text-heading" href="/delivery-and-payment">
            умови
          </Link>
        </InfoRow>
        <InfoRow
          icon={<Gift className="size-[18px]" strokeWidth={1.75} />}
          title={freeLine}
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

      {/* Floating pill bar while the main button is off screen (phones: full width; desktop: centred). */}
      <div
        aria-hidden={buyVisible}
        aria-label="Швидка покупка"
        data-floating-bottom
        className={cn(
          'fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-[760px] items-center gap-3 rounded-full border border-border bg-card py-2 pr-2 pl-2 shadow-[0_8px_30px_rgb(0_0_0/0.14)] transition-[translate,opacity] duration-300 md:bottom-5',
          buyVisible ? 'pointer-events-none translate-y-[140%] opacity-0' : 'translate-y-0 opacity-100',
        )}
        inert={buyVisible}
        role="region"
      >
        <button
          aria-label="Назад до варіантів товару"
          className="flex size-10 shrink-0 items-center justify-center rounded-full border border-border text-heading outline-none hover:border-heading focus-visible:ring-[3px] focus-visible:ring-ring/50"
          onClick={() => {
            buyRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
          }}
          type="button"
        >
          <ArrowUp className="size-4" />
        </button>
        {barImage?.url && (
          <span className="relative hidden size-11 shrink-0 overflow-hidden rounded-full bg-secondary sm:block">
            <Image alt="" className="object-cover" fill sizes="44px" src={barImage.url} />
          </span>
        )}
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-medium text-heading">{product.title}</p>
          {optionsLabel && (
            <p className="truncate text-xs text-muted-foreground">{optionsLabel}</p>
          )}
          <PriceTag className="sm:hidden" compareAt={crossed} price={shown} size="sm" />
        </div>
        <PriceTag
          className="hidden shrink-0 sm:flex"
          compareAt={crossed}
          price={shown}
          size="sm"
        />
        <AddToCart
          className="h-11 min-w-0 shrink rounded-full px-6"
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
    <li className="flex items-start gap-3 border-b border-border py-3 last:border-b-0">
      <span className="mt-px shrink-0 text-primary">{icon}</span>
      <span className="text-sm leading-snug">
        <span className="block font-semibold text-heading">{title}</span>
        <span className="text-muted-foreground">{children}</span>
      </span>
    </li>
  )
}
