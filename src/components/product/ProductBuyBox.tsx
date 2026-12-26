// Product page buy box: price (with the old price and «−N%» on sale), the automatic discount on this product under
// it («−10% на Biox до неділі», usePromoBadge; a discount that lowers every unit also lowers the shown price —
// promoPrice — with the usual price crossed out, as the cart will count it), one quiet muted line with «Оплата
// частинами» (Installments) and «+N бонусів» (BonusLine), option pills, «Більше — вигідніше» tiles
// (QuantityBreaks: they set the quantity; «Курс прийому» rows for consumables, lib/course) — or, when the product can be subscribed, «Як купити» (PurchaseOptions: the
// switch «Разова покупка | Підписка» over the same tiles row), quantity + «У кошик» + the wishlist heart, the stock line and «Отримаєте
// завтра…» (DeliveryEstimate), the shop's guarantee line (useCourse) or, out of stock, «Повідомити про наявність» (StockAlert: e-mail or Telegram), then quiet links
// «Порівняти» (CompareButton) and «Стежити за ціною», and a compact delivery info card (plain icons, no circles;
// its free-delivery line counts the cart: «Ще N ₴ до безкоштовної доставки», «З цим товаром — доставка безкоштовна»);
// plus the theme's floating «pill» buy bar (sticky_style
// pill: back-up arrow, photo, name, chosen options, price, «У кошик») that slides in at the bottom while
// the main button is out of view, on phones and desktop. Price, stock and button text swap in place, so a
// variant change doesn't move the page. Uses useProductSelection, AddToCart, QuantityStepper, PriceTag,
// next/image, lucide icons, formatUAH. What it knows (prices, stock room, quantity, free-delivery line) is ./useBuyBox;
// this file is only its look — a client's theme may replace it (src/themes/slots.json «ProductBuyBox»).
'use client'

import type { Product } from '@/payload-types'

import { AddToCart } from '@/components/Cart/AddToCart'
import { WishlistButton } from '@/components/Wishlist'
import { CompareButton } from '@/components/compare/CompareButton'
import { words } from '@/features/words'
import { cn } from '@/utilities/cn'
import { ArrowUp, Gift, RotateCcw, ShieldCheck, Tag, Truck, Wallet } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useEffect, useRef, useState } from 'react'

import { packDaysOf } from '@/lib/course'
import { useCourse } from '@/providers/ShopSettings'

import { DeliveryEstimate } from './DeliveryEstimate'
import { StockAlert } from './StockAlert'
import { WatchTelegram } from './WatchTelegram'
import { Installments } from './Installments'
import { PriceTag } from './PriceTag'
import { QuantityBreaks } from './QuantityBreaks'
import { QuantityStepper } from './QuantityStepper'
import { StockIndicator } from './StockIndicator'
import { VariantSelector } from './VariantSelector'
import { BonusLine } from './BonusLine'
import { InCartLine } from './InCartLine'
import { useBuyBox } from './useBuyBox'
import { PurchaseOptions, useSubscribeChoice } from './PurchaseOptions'

export function ProductBuyBox({ product }: { product: Product }) {
  const {
    price,
    optionsLabel,
    thumb,
    room,
    inventory,
    breaks,
    promo,
    promoted,
    group,
    shown,
    crossed,
    barImage,
    quantity,
    setQuantity,
    freeLine,
    freeWhere,
    max,
  } = useBuyBox(product)
  const sub = useSubscribeChoice(product)
  const soldOut = room === 0 && inventory === 0
  // «Курс прийому» for consumables with «Вистачає на …» unless the shop shows pieces; the guarantee line
  const course = useCourse()
  const packDays = course.pieces ? null : packDaysOf(product)
  // «Підписка» chosen: the price on top is the subscription's (the usual one crossed out), unless a sale is lower
  const subUnit =
    sub.days != null && sub.percent && price
      ? price - Math.round((price * sub.percent) / 10000) * 100
      : null
  const topPrice = subUnit !== null && subUnit < (shown ?? Infinity) ? subUnit : shown
  const topCrossed = topPrice !== shown ? price : crossed
  const buyRef = useRef<HTMLDivElement>(null)
  const [buyVisible, setBuyVisible] = useState(true)

  useEffect(() => {
    const el = buyRef.current
    if (!el) return
    // The quick-buy bar only once the main button row has scrolled away upwards or under the sticky header (64 px;
    // below the first screen the bar would cover the options the buyer is about to choose)
    const io = new IntersectionObserver(
      ([entry]) => setBuyVisible(entry.isIntersecting || entry.boundingClientRect.top > 64),
      { rootMargin: '-64px 0px 0px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])

  return (
    <div className="flex flex-col gap-6">
      {/* data-floating-avoid: the corner gift / chat buttons step aside instead of covering the price */}
      <div className="flex flex-col gap-2" data-floating-avoid>
        <div className="flex min-h-9 flex-wrap items-center gap-x-4 gap-y-1">
          <PriceTag badge compareAt={topCrossed} price={topPrice} size="lg" />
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

      {/* Sold out: no «2 шт. −5%» offers — a product without variants drops them, a sold-out variant dims them in
          place (another variant may have them; the page keeps its height) */}
      {!(soldOut && !product.enableVariants) && (
        <div
          aria-disabled={soldOut || undefined}
          className={soldOut ? 'pointer-events-none opacity-45' : undefined}
          inert={soldOut}
        >
          {sub.percent !== null ? (
            <PurchaseOptions
              choice={sub}
              max={max}
              popular={breaks.popular}
              price={price ?? 0}
              promoted={promoted}
              group={group}
              quantity={quantity}
              setQuantity={setQuantity}
              packDays={packDays}
              tiers={breaks.tiers}
            />
          ) : (
            <QuantityBreaks
              max={max}
              onChange={setQuantity}
              popular={breaks.popular}
              price={price ?? 0}
              promoted={promoted}
              group={group}
              packDays={packDays}
              quantity={Math.min(quantity, max)}
              tiers={breaks.tiers}
            />
          )}
        </div>
      )}

      <div className="flex flex-col gap-3">
        <div className="flex gap-3" data-floating-avoid ref={buyRef}>
          {/* Sold out: no quantity to choose, and «Закінчився» gets the room (at 360 px it was cut) */}
          {!soldOut && (
            <QuantityStepper max={max} onChange={setQuantity} value={Math.min(quantity, max)} />
          )}
          <AddToCart
            className="h-12 min-w-0 flex-1"
            product={product}
            quantity={quantity}
            subscribeDays={sub.days}
          />
          <WishlistButton
            className="size-12 shrink-0"
            product={{
              id: product.id,
              slug: product.slug,
              title: product.title,
              image: thumb?.url ?? undefined,
            }}
            variant="outline"
          />
        </div>
        <InCartLine fallback={<StockIndicator product={product} />} product={product} />
        {/* The shop's guarantee line (CheckoutSettings.course.guarantee), only while it can be bought */}
        {course.guarantee && !(room === 0 && inventory === 0) && (
          <p className="flex items-start gap-2 text-sm text-muted-foreground">
            <RotateCcw
              aria-hidden
              className="mt-px size-4.5 shrink-0 p-px text-primary"
              strokeWidth={1.9}
            />
            <span>
              {/* The last two words and «· умови» never break apart */}
              {course.guarantee.replace(/\s+(\S+)\s*$/, '\u00a0$1')}
              {course.guaranteeLink && (
                <>
                  {'\u00a0· '}
                  <Link
                    className="underline underline-offset-2 hover:text-heading"
                    href={course.guaranteeLink}
                  >
                    умови
                  </Link>
                </>
              )}
            </span>
          </p>
        )}
        {/* Out of stock: «Повідомити про наявність» (e-mail or Telegram); otherwise the delivery date */}
        {room === 0 && inventory === 0 ? (
          <StockAlert productId={product.id} />
        ) : (
          <DeliveryEstimate />
        )}
        {/* Quiet extras: compare and the price watch */}
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
          <CompareButton
            product={{
              id: product.id,
              slug: product.slug ?? '',
              title: product.title,
              image: thumb?.url ?? null,
            }}
            variant="text"
          />
          <WatchTelegram kind="price" productId={product.id} />
        </div>
      </div>

      <ul className="rounded-lg border border-border bg-card px-4">
        <InfoRow icon={<Truck className="size-4.5" strokeWidth={1.75} />} title={words.dispatch}>
          {/* Parts break only at «·»: never a lone «умови» on a line */}
          {words.carriers} ·{' '}
          <span className="whitespace-nowrap">
            1–3 дні ·{' '}
            <Link
              className="underline underline-offset-2 hover:text-heading"
              href="/delivery-and-payment"
            >
              умови
            </Link>
          </span>
        </InfoRow>
        <InfoRow
          icon={
            freeWhere ? (
              <Gift className="size-4.5" strokeWidth={1.75} />
            ) : (
              <Wallet className="size-4.5" strokeWidth={1.75} />
            )
          }
          title={freeLine}
        >
          {/* The same rule as the cart and checkout: a courier is never free */}
          {freeWhere && (
            <>
              <span className="whitespace-nowrap">{freeWhere}.</span>{' '}
            </>
          )}
          <span className="whitespace-nowrap">Оплата при отриманні</span>{' '}
          <span className="whitespace-nowrap">або карткою онлайн</span>
        </InfoRow>
        {/* The shop's promise about its goods («Пластик на рослинній основі») isn't about what stands outside the
            catalogue's sections (gift packaging) */}
        {!!product.categories?.length && (
          <InfoRow
            icon={<ShieldCheck className="size-4.5" strokeWidth={1.75} />}
            title={words.trust.title}
          >
            {words.trust.text}
            {words.trust.link && (
              <>
                {' '}
                ·{' '}
                <Link
                  className="whitespace-nowrap underline underline-offset-2 hover:text-heading"
                  href={words.trust.link.href}
                >
                  {words.trust.link.label}
                </Link>
              </>
            )}
          </InfoRow>
        )}
      </ul>

      {/* Floating pill bar while the main button is off screen (phones: full width; desktop: centred). */}
      <div
        aria-hidden={buyVisible}
        aria-label="Швидка покупка"
        data-floating-bottom
        className={cn(
          'fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-190 items-center gap-3 rounded-full border border-border bg-card py-2 pr-2 pl-2 shadow-[0_8px_30px_rgb(0_0_0/0.14)] transition-[translate,opacity] duration-300 md:bottom-5',
          buyVisible
            ? 'pointer-events-none translate-y-[140%] opacity-0'
            : 'translate-y-0 opacity-100',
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
          {optionsLabel && <p className="truncate text-xs text-muted-foreground">{optionsLabel}</p>}
          <PriceTag className="sm:hidden" compareAt={crossed} price={shown} size="sm" />
        </div>
        <PriceTag className="hidden shrink-0 sm:flex" compareAt={crossed} price={shown} size="sm" />
        <AddToCart
          className="h-11 min-w-0 shrink rounded-full px-6"
          product={product}
          quantity={quantity}
          size="default"
          subscribeDays={sub.days}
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
