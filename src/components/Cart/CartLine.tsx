// One line of the cart: CartLine (photo with «−N%» and «Додано» for a few seconds after «У кошик», title, options,
// the line's discounts, subscription, delete, − / +, price after discounts with the old one crossed out), GiftLine (a
// «Подарунок» discount's 1 ₴ line) and CartHints (the nearest «Ще N ₴ до подарунка» hint). Drawn by ./CartSets in
// the drawer (./CartModal) and on /checkout; ./OrderTotals shows CartHints. Uses next/image, formatUAH, lib/sale,
// ./cartDrawer (the just-added flash), ./lines, DeleteItemButton, EditItemQuantityButton, subscription/CartSubLine.
'use client'

import type { Product, Variant } from '@/payload-types'

import { CartSubLine } from '@/components/subscription/CartSubLine'
import type { CartPrice } from '@/lib/discounts/cartPricing'
import { formatUAH } from '@/lib/currency'
import { discountPercent } from '@/lib/sale'
import { useVariantDisplay } from '@/providers/ShopSettings'
import { cn } from '@/utilities/cn'
import { tieNumbers } from '@/utilities/tieNumbers'
import { Check, Gift, Layers, Sparkles } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useEffect, useRef, useState } from 'react'

import type { CartItem } from './index'
import { LINE_ADDED_EVENT, wasJustAdded } from './cartDrawer'
import { DeleteItemButton } from './DeleteItemButton'
import { EditItemQuantityButton } from './EditItemQuantityButton'
import { lineImage, lineOptions } from './lines'

/** «Ще 120 ₴ — і шейкер у подарунок»: the one hint nearest to come true (the engine sorts them; docs/DISCOUNTS.md
 * §5.2), a plain line in the goals box (./OrderTotals CartGoals) under the free-shipping progress. */
export function CartHints({ hints, sets = [] }: { hints: string[]; sets?: string[] }) {
  if (!hints.length && !sets.length) return null
  return (
    <ul aria-live="polite" className="flex flex-col gap-1.5">
      {/* One per kind of goods («Кухня: …», «Сортери: …»): each has its own count, so all are shown */}
      {sets.map((h) => (
        <li className="flex items-start gap-2 text-sm text-foreground" key={h}>
          <Layers aria-hidden className="mt-0.5 size-4 shrink-0 text-primary" strokeWidth={1.75} />
          <span className="text-pretty">{setHintText(h)}</span>
        </li>
      ))}
      {hints.slice(0, 1).map((h) => (
        <li className="flex items-start gap-2 text-sm text-foreground" key={h}>
          <Sparkles
            aria-hidden
            className="mt-0.5 size-4 shrink-0 text-primary"
            strokeWidth={1.75}
          />
          {/* «Ще 1 311 ₴ до подарунка: Шейкер Biotech Wave» — the sum stays with «до», the name whole on its own
              (the engine's «Ще 1 311 ₴ — і Шейкер … у подарунок» broke after «і» in the narrow drawer) */}
          <span className="text-pretty">{hintText(h)}</span>
        </li>
      ))}
    </ul>
  )
}

/** «Кухня: ще 2 товари — і знижка −11%…»: the kind of goods stands out. */
function setHintText(h: string): React.ReactNode {
  const at = h.indexOf(':')
  return (
    <>
      <strong className="font-semibold text-heading">{h.slice(0, at + 1)}</strong>
      {tieNumbers(h.slice(at + 1))}
    </>
  )
}

function hintText(h: string): React.ReactNode {
  const m = h.match(/^Ще (.+?) — і (.+?) у подарунок\.?$/)
  if (!m) return tieNumbers(h)
  return (
    <>
      Ще {tieNumbers(m[1])}
      {' '}до подарунка:{' '}
      <strong className="font-semibold whitespace-nowrap text-heading">{m[2]}</strong>
    </>
  )
}

/**
 * A gift line from a «Подарунок» discount: photo, title, options, «1 ₴ — символічно», 1 ₴ with the price crossed out.
 * The gift arrives with the engine's answer, after the other lines, so its photo starts loading later: until it is
 * there (or when the gift has no photo, or it fails) a gift icon sits on the tile instead of an empty square. The photo
 * loads eagerly (lazy loading waited for the drawer's slide-in and left the tile blank on phones).
 */
export function GiftLine({ gift }: { gift: CartPrice['gifts'][number] }) {
  const href = gift.slug
    ? `/products/${gift.slug}${gift.variant ? `?variant=${gift.variant}` : ''}`
    : undefined
  const [broken, setBroken] = useState(false)
  return (
    <li
      data-gift=""
      className="flex items-center gap-3 border-b border-border pt-2 pb-3 last:border-b-0"
    >
      <div className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-secondary text-primary">
        <Gift aria-hidden className="size-5" strokeWidth={1.5} />
        {gift.image && !broken && (
          <Image
            alt=""
            className="object-cover"
            fill
            loading="eager"
            onError={() => setBroken(true)}
            sizes="48px"
            src={gift.image}
          />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        {href ? (
          <Link
            className="line-clamp-1 text-sm leading-snug font-medium text-heading hover:text-primary"
            href={href}
          >
            {gift.title}
          </Link>
        ) : (
          <p className="line-clamp-1 text-sm leading-snug font-medium text-heading">{gift.title}</p>
        )}
        {/* The variant and why 1 ₴, not 0 ₴ (a fiscal register doesn't take a 0 ₴ line) in one quiet line */}
        <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
          {/* «500 мл»: a number stays with its unit */}
          {(gift.options || 'у подарунок').replace(/(\d) (?=\S)/g, '$1\u00a0')}
          <span className="whitespace-nowrap">{'\u00a0· '}1 ₴ для чека</span>
        </p>
      </div>
      <span className="flex shrink-0 flex-col items-end leading-tight tabular-nums">
        <span className="text-sm font-semibold text-sale">{formatUAH(gift.total)}</span>
        <s className="text-xs text-muted-foreground">
          <span className="sr-only">Звичайна ціна </span>
          {formatUAH(gift.price)}
        </s>
      </span>
    </li>
  )
}

export type LineProps = {
  item: CartItem
  product: Product
  variant: Variant | null
  price: number
  old: number | null
  /** This line as the engine priced it: its own discounts and the line after them. */
  priced?: CartPrice['lines'][number]
  /** Units of this line shown in a set card (./CartSets): the line shows only the rest. */
  inSets?: number
  /** What those units cost on the set cards (kopecks), taken out of the line's total. */
  inSetsTotal?: number
}

export function CartLine({
  item,
  product,
  variant,
  price,
  old,
  priced,
  inSets = 0,
  inSetsTotal = 0,
}: LineProps) {
  const { typeLabel } = useVariantDisplay()
  const flashRef = useRef<HTMLSpanElement>(null)
  // «Додано» over the photo for a few seconds (remark №3: among the gift and the recommendations the new line was hard
  // to find); over the photo, so nothing moves
  const [fresh, setFresh] = useState(false)
  // The product just added with «У кошик»: the line lights up softly once and scrolls into view
  // (on mount for a new line; LINE_ADDED_EVENT for a line already shown or added from the drawer's recommendations)
  useEffect(() => {
    let off = 0
    const flash = () => {
      const el = flashRef.current
      if (!el || !wasJustAdded(product.id, variant?.id)) return
      setFresh(true)
      window.clearTimeout(off)
      off = window.setTimeout(() => setFresh(false), 4000)
      // After the drawer is painted: scrolling now would make the browser lay the page out once more before the
      // first frame (the tap felt slower)
      requestAnimationFrame(() =>
        setTimeout(() => el.parentElement?.scrollIntoView({ block: 'nearest' })),
      )
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      el.animate(
        [{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 1, offset: 0.55 }, { opacity: 0 }],
        {
          delay: 250,
          duration: 2200,
          easing: 'ease-out',
        },
      )
    }
    flash()
    window.addEventListener(LINE_ADDED_EVENT, flash)
    return () => {
      window.removeEventListener(LINE_ADDED_EVENT, flash)
      window.clearTimeout(off)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const image = lineImage(product, variant)
  const options = lineOptions(variant, typeLabel)
  const href = `/products/${product.slug}${variant ? `?variant=${variant.id}` : ''}`
  const percent = discountPercent(price, old)
  // The units outside the sets; the set's share of the line («bundle») is shown on its card
  const quantity = item.quantity - inSets
  const all = priced?.discounts ?? []
  // («positions» names the units outside, lib/discounts/propose groups)
  const discounts = inSets ? all.filter((d) => d.id !== 'bundle') : all
  // After the line's own discounts; crossed out: the old price, or the price when only a discount lowers it
  const lineTotal = priced ? priced.total - inSetsTotal : price * quantity
  const crossed = old ? old * quantity : discounts.length ? price * quantity : null

  return (
    <li className="relative flex gap-4 border-b border-border py-4 last:border-b-0">
      <span
        aria-hidden
        className="pointer-events-none absolute -inset-x-2 inset-y-1.5 rounded-xl bg-primary/10 opacity-0"
        ref={flashRef}
      />
      <div className="relative shrink-0">
        <Link
          aria-hidden
          className="relative block size-20 overflow-hidden rounded-[10px] bg-secondary"
          href={href}
          tabIndex={-1}
        >
          {image?.url && (
            <Image alt="" className="object-cover" fill sizes="80px" src={image.url} />
          )}
          <span
            aria-hidden={!fresh}
            className={cn(
              'absolute inset-x-1 bottom-1 flex items-center justify-center gap-1 rounded-md bg-primary py-0.5 text-[11px] font-semibold text-primary-foreground transition-opacity duration-500',
              fresh ? 'opacity-100' : 'opacity-0',
            )}
          >
            <Check aria-hidden className="size-3" strokeWidth={3} />
            Додано
          </span>
        </Link>
        {percent > 0 && (
          <span className="absolute top-1.5 left-1.5 rounded-full bg-primary px-1.5 py-0.5 text-[11px] leading-none font-bold text-primary-foreground">
            −{percent}%
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <Link
              className="line-clamp-3 text-[15px] leading-snug font-medium text-balance text-heading hover:text-primary"
              href={href}
            >
              {/* «Омега 3-6-9» doesn't break at its hyphens */}
              {product.title.replace(/(\d)-(?=\d)/g, '$1‑')}
            </Link>
            {options && <p className="mt-0.5 text-xs text-muted-foreground">{options}</p>}
            {discounts
              .filter((d) => d.id !== 'subscription')
              .map((d) => (
                <p className="mt-0.5 text-xs text-muted-foreground" key={d.id}>
                  {tieNumbers(d.title)}
                </p>
              ))}
            <CartSubLine product={product} quantity={quantity} variant={variant} />
          </div>
          <DeleteItemButton
            className="-mt-1 -mr-2"
            count={inSets ? quantity : undefined}
            item={item}
          />
        </div>

        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          <div
            aria-label={`Кількість: ${quantity}`}
            className="flex h-9 items-center rounded-[10px] border border-border bg-card"
            role="group"
          >
            <EditItemQuantityButton item={item} type="minus" />
            <span className="w-7 text-center text-sm text-heading tabular-nums">{quantity}</span>
            <EditItemQuantityButton item={item} type="plus" />
          </div>
          <span className="flex flex-col items-end leading-tight tabular-nums">
            <span
              className={
                crossed
                  ? 'text-[15px] font-semibold text-sale'
                  : 'text-[15px] font-semibold text-heading'
              }
            >
              {formatUAH(lineTotal)}
            </span>
            {crossed && (
              <s className="text-xs text-muted-foreground">
                <span className="sr-only">Звичайна ціна </span>
                {formatUAH(crossed)}
              </s>
            )}
          </span>
        </div>
      </div>
    </li>
  )
}
