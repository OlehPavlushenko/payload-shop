// The cart's lines grouped by «Збери свій набір» sets (shared by the cart drawer and the checkout summary):
// - each set the buyer built is a calm card of its own (white, thin border, no tint) — «Набір «…»», «4 товари · −15%», its products
//   (one unit each at its regular price — the set's discount is one sum in the header; × takes one out),
//   a footer with what it saves (muted) and «Змінити» (the builder in edit mode: /bundle/<slug>?edit=<claim>, the same set is changed) and «Прибрати набір» (its units leave the cart);
// - a set that fell below the first tier (a product left the cart) is a dashed hint «ще N — і −X%» with «Доповнити»;
// - the other units stay ordinary lines (CartLine with `inSets`, so a line partly in a set shows only the rest);
// - a set made a gift shows «Подарунок · <packaging>» and the card text; «Прибрати набір» takes its packaging too;
// - gift lines last, under their own «Подарунок до замовлення» label (not counted in «Кошик (N)»).
// The sets come from the discounts engine's answer (CartPrice.sets: which line gave each unit and what it got off),
// so the cards always match the prices; before its first answer, from lib/bundles counted here (the cheapest line
// of each product). When the engine chose better discounts without the bundle, there are no cards.
// Uses lib/bundles (claims), the ecommerce plugin's useCart, CartLine/GiftLine from ./CartModal, lineImage from ./lines, next/image.
'use client'

import type { CartPrice } from '@/lib/discounts/cartPricing'
import type { BundleGroup, PartialSet } from '@/lib/bundles'

import { formatUAH } from '@/lib/currency'
import { removeClaim, removeFromClaim } from '@/lib/bundles'
import { cn } from '@/utilities/cn'
import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Gift, Layers, Plus, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useState } from 'react'

import { closeCartDrawer } from './cartDrawer'
import { CartLine, GiftLine, type LineProps } from './CartModal'
import { lineImage, lineOptions } from './lines'

type Line = Omit<LineProps, 'priced' | 'inSets'>
type SetRow = { index: number; line: Line; price: number; after: number }

/** Split the cart into set cards and the units left as ordinary lines. */
export function splitCart(lines: Line[], groups: BundleGroup[], priced: CartPrice | null) {
  const taken = lines.map(() => 0)
  // The engine's answer has the last word
  if (priced) {
    const sets = (priced.sets ?? []).map((s) => {
      const rows: SetRow[] = s.lines
        .filter((x) => lines[x.index])
        .map((x) => {
          taken[x.index]++
          const price = lines[x.index].price
          return { index: x.index, line: lines[x.index], price, after: price - x.amount }
        })
      const discount = s.lines.reduce((sum, x) => sum + x.amount, 0)
      const group: BundleGroup = {
        slug: s.slug,
        title: s.title,
        count: rows.length,
        percent: s.percent,
        discount,
        claim: s.claim,
        products: rows.map((r) => ({ product: r.line.product.id, price: r.price })),
        gift: groups.find((g) => g.claim === s.claim)?.gift,
      }
      return { group, rows }
    })
    return { sets, taken }
  }
  const left = lines.map((l) => l.item.quantity || 0)
  const sets = groups.map((g) => {
    const rows: SetRow[] = []
    for (const { product } of g.products) {
      const idx = lines
        .map((_, i) => i)
        .filter((i) => lines[i].product.id === product && left[i] > 0)
        .sort((a, b) => lines[a].price - lines[b].price)[0]
      if (idx === undefined) continue
      left[idx]--
      taken[idx]++
      const price = lines[idx].price
      rows.push({ index: idx, line: lines[idx], price, after: Math.round((price * (100 - g.percent)) / 100) })
    }
    return { group: g, rows }
  })
  return { sets, taken }
}

/** The cart's items: set cards, then ordinary lines, then gifts (as <li>s of the caller's list). */
export function CartItems({
  lines,
  priced,
  groups,
  partial,
}: {
  lines: Line[]
  priced: CartPrice | null
  groups: BundleGroup[]
  partial: PartialSet[]
}) {
  const { sets, taken } = splitCart(lines, groups, priced)
  return (
    <>
      {sets.map(({ group, rows }) => (
        <SetCard group={group} key={`set-${group.claim}`} rows={rows} wrap={group.gift?.wrap ? (lines.find((l) => l.product.id === group.gift?.wrap) ?? null) : null} />
      ))}
      {partial.map((s) => (
        <PartialHint key={`partial-${s.claim}`} set={s} />
      ))}
      {lines.map((line, i) =>
        (line.item.quantity || 0) - taken[i] > 0 ? (
          <CartLine key={line.item.id ?? i} {...line} inSets={taken[i]} priced={priced?.lines[i]} />
        ) : null,
      )}
      {/* Gifts apart from the bought lines (they are not counted in «Кошик (N)») */}
      {!!priced?.gifts.length && (
        // data-label: a heading row, not an item (the checkout's «Показати ще N» skips it)
        <li
          className="flex items-center gap-2 pt-4 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase"
          data-label=""
        >
          <Gift aria-hidden className="size-3.5 text-primary" />
          {priced.gifts.length > 1 ? 'Подарунки до замовлення' : 'Подарунок до замовлення'}
        </li>
      )}
      {priced?.gifts.map((g) => <GiftLine gift={g} key={`gift-${g.product}-${g.variant ?? 0}`} />)}
    </>
  )
}

function SetCard({ group, rows, wrap }: { group: BundleGroup; rows: SetRow[]; wrap: Line | null }) {
  const { decrementItem, isLoading } = useCart()
  const [busy, setBusy] = useState(false)
  const full = rows.reduce((s, r) => s + r.price, 0)

  // One unit of each product leaves the cart, then the set is forgotten
  const removeSet = async () => {
    setBusy(true)
    try {
      for (const r of rows) if (r.line.item.id) await decrementItem(r.line.item.id)
      // Its packaging goes with it
      if (wrap?.item.id) await decrementItem(wrap.item.id)
      removeClaim(group.claim)
    } finally {
      setBusy(false)
    }
  }
  const removeOne = async (r: SetRow) => {
    if (!r.line.item.id) return
    setBusy(true)
    try {
      await decrementItem(r.line.item.id)
      removeFromClaim(group.claim, r.line.product.id)
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="border-b border-border py-4 last:border-b-0">
      <div
        aria-label={`Набір «${group.title}»`}
        className={cn(
          'rounded-[14px] border border-border bg-card transition-opacity',
          busy && 'pointer-events-none opacity-60',
        )}
        role="group"
      >
        <div className="flex items-start gap-3 px-3.5 pt-3 pb-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-[9px] bg-secondary text-heading">
            <Layers aria-hidden className="size-4" strokeWidth={1.75} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-sm leading-snug font-semibold text-heading">{group.title.replace(/-/g, '\u2011')}</p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {group.count} {group.count < 5 ? 'товари' : 'товарів'} у наборі · −{group.percent}%
            </p>
          </div>
          <span className="flex flex-col items-end leading-tight tabular-nums">
            <span className="text-[15px] font-semibold text-sale">{formatUAH(full - group.discount)}</span>
            <s className="text-xs text-muted-foreground">
              <span className="sr-only">Без знижки </span>
              {formatUAH(full)}
            </s>
          </span>
        </div>

        {group.gift && (
          <p className="mx-3.5 mb-2.5 flex items-start gap-2 rounded-[9px] bg-secondary px-2.5 py-2 text-xs text-heading">
            <Gift aria-hidden className="mt-px size-3.5 shrink-0 text-primary" />
            <span className="min-w-0">
              <b className="font-semibold">Подарунок</b>
              {wrap ? ` · ${wrap.product.title}` : ''}
              {group.gift.card && <span className="mt-0.5 line-clamp-2 break-words text-muted-foreground italic">«{group.gift.card}»</span>}
            </span>
          </p>
        )}
        <ul className="mx-3.5 divide-y divide-border border-y border-border">
          {rows.map((r) => {
            const image = lineImage(r.line.product, r.line.variant)
            const options = lineOptions(r.line.variant)
            const href = `/products/${r.line.product.slug}${r.line.variant ? `?variant=${r.line.variant.id}` : ''}`
            return (
              <li className="flex items-center gap-3 py-2" key={`${r.index}-${r.line.product.id}`}>
                <Link
                  aria-hidden
                  className="relative size-10 shrink-0 overflow-hidden rounded-[8px] bg-secondary"
                  href={href}
                  tabIndex={-1}
                >
                  {image?.url && <Image alt="" className="object-cover" fill sizes="44px" src={image.url} />}
                </Link>
                <div className="min-w-0 flex-1">
                  <Link className="line-clamp-2 text-sm leading-snug font-medium text-heading hover:text-primary" href={href}>
                    {r.line.product.title}
                  </Link>
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {/* The regular price: the set's discount is one sum in its header (per-unit shares would show kopecks) */}
                    {options ? `${options} · ` : ''}1 шт. · {formatUAH(r.price)}
                  </p>
                </div>
                <button
                  aria-label={`Прибрати «${r.line.product.title}» з набору й кошика`}
                  className="flex size-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors outline-none hover:bg-card hover:text-heading focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:opacity-40"
                  disabled={isLoading || busy}
                  onClick={() => removeOne(r)}
                  title="Прибрати з набору"
                  type="button"
                >
                  <X className="size-3.5" />
                </button>
              </li>
            )
          })}
        </ul>

        <div className="flex items-center justify-between gap-3 px-3.5 py-2 text-xs">
          <span className="text-muted-foreground tabular-nums">Економія {formatUAH(group.discount)}</span>
          <span className="flex items-center gap-3">
            <Link className="font-medium text-primary hover:underline" href={`/bundle/${group.slug}?edit=${group.claim}`} onClick={closeCartDrawer}>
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

function PartialHint({ set }: { set: PartialSet }) {
  return (
    <li className="border-b border-border py-4 last:border-b-0">
      <div className="flex items-center gap-3 rounded-[14px] border border-dashed border-primary/40 px-3.5 py-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-[10px] bg-primary/10 text-primary">
          <Layers aria-hidden className="size-[18px]" strokeWidth={1.75} />
        </span>
        <p className="min-w-0 flex-1 text-sm leading-snug text-heading">
          <span className="font-semibold">{set.title}</span>: {set.count} з {set.count + set.need}.{' '}
          <span className="text-muted-foreground">
            Додайте ще {set.need} — і −{set.percent}% на набір.
          </span>
        </p>
        <Link
          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
          href={`/bundle/${set.slug}?edit=${set.claim}`}
          onClick={closeCartDrawer}
        >
          <Plus aria-hidden className="size-3.5" />
          Доповнити
        </Link>
      </div>
    </li>
  )
}
