// One «Збери свій набір» set in the cart (./CartSets): SetCard — «Набір «…»», «4 товари · −15%», its products (one unit
// each at its regular price; × takes one out), a gift set's card text and packaging row, what it saves, «Змінити» (the
// builder in edit mode) and «Прибрати набір»; PartialHint — a set below its first tier as a dashed «ще N — і −X%» with
// «Доповнити» and × («не збирати»). Uses lib/bundles (claims), the ecommerce plugin's useCart, ./lines, next/image.
'use client'

import type { BundleGroup, PartialSet } from '@/lib/bundles'

import { nbsp } from '@/components/Accent'
import { formatUAH } from '@/lib/currency'
import { removeClaim, removeFromClaim, setClaimGift } from '@/lib/bundles'
import { useVariantDisplay } from '@/providers/ShopSettings'
import { cn } from '@/utilities/cn'
import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Gift, Layers, Plus, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useRef, useState } from 'react'

import { closeCartDrawer } from './cartDrawer'
import type { LineProps } from './CartLine'
import { lineImage, lineOptions } from './lines'

export type Line = Omit<LineProps, 'priced' | 'inSets'>
export type SetRow = { index: number; line: Line; price: number; after: number }

export function SetCard({
  group,
  rows,
  why,
  wrap,
}: {
  group: BundleGroup
  rows: SetRow[]
  /** Loose goods that fill this set: «і ще 2 товари поруч: разом 7» */
  why?: string
  wrap: SetRow | null
}) {
  const { decrementItem, isLoading } = useCart()
  const [busy, setBusy] = useState(false)
  const { typeLabel } = useVariantDisplay()
  const cardRef = useRef<HTMLDivElement>(null)
  // A row's × leaves the DOM: keep the focus on the card and the list where it was (no jump to the top)
  const keepPlace = () => {
    const box = cardRef.current?.closest<HTMLElement>('.overflow-y-auto') ?? null
    const top = box?.scrollTop ?? 0
    cardRef.current?.focus({ preventScroll: true })
    return () => requestAnimationFrame(() => box && (box.scrollTop = top))
  }
  // The card's sums include its packaging (the set as the buyer pays for it)
  const full = rows.reduce((s, r) => s + r.price, 0) + (wrap?.price ?? 0)
  // A set without its own discount shows its goods after the other product discounts (./CartSets plainShares)
  const now = group.percent
    ? full - group.discount
    : rows.reduce((s, r) => s + r.after, 0) + (wrap?.after ?? 0)

  // One unit of each product leaves the cart, then the set is forgotten
  const removeSet = async () => {
    setBusy(true)
    try {
      for (const r of rows) if (r.line.item.id) await decrementItem(r.line.item.id)
      // Its packaging goes with it
      if (wrap?.line.item.id) await decrementItem(wrap.line.item.id)
      removeClaim(group.claim)
    } finally {
      setBusy(false)
    }
  }
  const removeOne = async (r: SetRow) => {
    if (!r.line.item.id) return
    setBusy(true)
    const restore = keepPlace()
    try {
      await decrementItem(r.line.item.id)
      // The packaging: the set stays a gift (with its card), just without it
      if (r === wrap) setClaimGift(group.claim, group.gift?.card ? { card: group.gift.card } : {})
      else removeFromClaim(group.claim, r.line.product.id, r.line.variant?.id ?? null)
    } finally {
      setBusy(false)
      restore()
    }
  }

  return (
    // No divider of its own: the card's border separates it (two set cards don't get a line between them)
    <li className="py-3 first:pt-4">
      <div
        aria-label={`Набір «${group.title}»`}
        className={cn(
          'rounded-[14px] border border-border bg-card transition-opacity outline-none',
          busy && 'pointer-events-none opacity-60',
        )}
        ref={cardRef}
        role="group"
        tabIndex={-1}
      >
        <div className="flex items-start gap-3 px-3.5 pt-3 pb-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-secondary text-heading">
            <Layers aria-hidden className="size-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-sm leading-snug font-semibold text-heading">
              {group.title.replace(/-/g, '\u2011')}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {group.count} {group.count < 5 ? 'товари' : 'товарів'} у наборі
              {group.percent > 0 && <> · −{group.percent}%</>}
            </p>
            {why && now < full && <p className="text-xs text-muted-foreground">{why}</p>}
          </div>
          <span className="flex flex-col items-end leading-tight tabular-nums">
            <span
              className={cn('text-[15px] font-semibold', now < full ? 'text-sale' : 'text-heading')}
            >
              {formatUAH(now)}
            </span>
            {now < full && (
              <s className="text-xs text-muted-foreground">
                <span className="sr-only">Без знижки </span>
                {formatUAH(full)}
              </s>
            )}
          </span>
        </div>

        {group.gift && (
          <p className="mx-3.5 mb-2.5 flex items-start gap-2 rounded-[9px] bg-secondary px-2.5 py-2 text-xs text-heading">
            <Gift aria-hidden className="mt-px size-3.5 shrink-0 text-primary" />
            <span className="min-w-0">
              <b className="font-semibold">Подарунок</b>
              {wrap ? '' : ' · без пакування'}
              {group.gift.card && (
                <span className="mt-0.5 line-clamp-2 wrap-break-word text-muted-foreground italic">
                  «{group.gift.card}»
                </span>
              )}
            </span>
          </p>
        )}
        <ul className="mx-3.5 divide-y divide-border border-y border-border">
          {/* Units of the same line (a product twice in the set) are one row «2 шт.»; × takes one out */}
          {[
            ...rows.filter((r, k) => rows.findIndex((x) => x.index === r.index) === k),
            ...(wrap ? [wrap] : []),
          ].map((r) => {
            const isWrap = r === wrap
            const qty = isWrap ? 1 : rows.filter((x) => x.index === r.index).length
            const image = lineImage(r.line.product, r.line.variant)
            const options = lineOptions(r.line.variant, typeLabel)
            const href = `/products/${r.line.product.slug}${r.line.variant ? `?variant=${r.line.variant.id}` : ''}`
            return (
              <li className="flex items-center gap-3 py-2" key={`${r.index}-${r.line.product.id}`}>
                <Link
                  aria-hidden
                  className="relative size-10 shrink-0 overflow-hidden rounded-tight bg-secondary"
                  href={href}
                  tabIndex={-1}
                >
                  {image?.url && (
                    <Image alt="" className="object-cover" fill sizes="44px" src={image.url} />
                  )}
                </Link>
                <div className="min-w-0 flex-1">
                  <Link
                    className="line-clamp-2 text-sm leading-snug font-medium text-heading hover:text-primary"
                    href={href}
                  >
                    {nbsp(r.line.product.title)}
                  </Link>
                  {/* The regular price: the set's discount is one sum in its header (per-unit shares would show kopecks);
                      the variant on its own line, «2 × 1 685 ₴» for repeats */}
                  {options && !isWrap && <p className="text-xs text-muted-foreground">{options}</p>}
                  <p className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                    {isWrap ? 'Пакування · ' : ''}
                    {qty > 1 ? `${qty} × ` : ''}
                    {formatUAH(r.price)}
                  </p>
                </div>
                <button
                  aria-label={
                    isWrap
                      ? `Прибрати пакування «${r.line.product.title}»`
                      : `Прибрати «${r.line.product.title}» з набору й кошика`
                  }
                  className="relative flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none after:absolute after:-inset-1.5 hover:bg-card hover:text-heading focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40"
                  disabled={isLoading || busy}
                  onClick={() => removeOne(r)}
                  title={isWrap ? 'Прибрати пакування' : 'Прибрати з набору'}
                  type="button"
                >
                  <X className="size-3.5" />
                </button>
              </li>
            )
          })}
        </ul>

        <div className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs">
          <span className="text-muted-foreground tabular-nums">
            {group.discount > 0 && <>Економія {formatUAH(group.discount)}</>}
          </span>
          <span className="flex items-center gap-3">
            <Link
              className="font-medium text-primary hover:underline"
              href={`/bundle/${group.slug}?edit=${group.claim}`}
              onClick={closeCartDrawer}
            >
              Змінити
            </Link>
            <button
              className="text-muted-foreground underline-offset-4 hover:text-heading hover:underline disabled:opacity-40"
              disabled={isLoading || busy}
              onClick={removeSet}
              type="button"
            >
              Прибрати набір
            </button>
          </span>
        </div>
      </div>
    </li>
  )
}

export function PartialHint({ set }: { set: PartialSet }) {
  return (
    <li className="border-b border-border py-4 last:border-b-0">
      <div className="relative flex items-start gap-3 rounded-[14px] border border-dashed border-primary/40 px-3.5 py-3">
        {/* Changed one's mind: the set goes, its products stay in the cart as ordinary lines (each has its bin) */}
        <button
          aria-label={`Не збирати «${set.title}» (товари залишаться в кошику)`}
          className="absolute -top-2.5 -right-2.5 grid size-6 place-items-center rounded-full border bg-card text-muted-foreground shadow-sm transition-colors after:absolute after:-inset-2 hover:border-heading hover:text-heading"
          onClick={() => removeClaim(set.claim)}
          title="Не збирати набір — товари залишаться в кошику"
          type="button"
        >
          <X aria-hidden className="size-3.5" />
        </button>
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-primary/10 text-primary">
          <Layers aria-hidden className="size-4.5" strokeWidth={1.75} />
        </span>
        {/* Text, then «Доповнити» under it (beside it the text was squeezed to a 105 px column on phones) */}
        <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
          <p className="text-sm leading-snug text-heading">
            <span className="font-semibold">{set.title}</span>
            {set.gift && (
              <span className="ml-1.5 inline-flex items-center gap-1 align-[1px] text-xs font-medium text-primary">
                <Gift aria-hidden className="size-3.5" />
                подарунок
              </span>
            )}
            : {set.count} з {set.count + set.need}.{' '}
            <span className="whitespace-nowrap text-muted-foreground">
              Додайте ще {set.need}
              {set.percent > 0 ? (
                <>
                  {'\u00a0— і\u00a0'}−{set.percent}%{'\u00a0'}на набір.
                </>
              ) : (
                '\u00a0— і набір готовий.'
              )}
            </span>
          </p>
          <Link
            className="inline-flex items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            href={`/bundle/${set.slug}?edit=${set.claim}`}
            onClick={closeCartDrawer}
          >
            <Plus aria-hidden className="size-3.5" />
            Доповнити
          </Link>
        </div>
      </div>
    </li>
  )
}
