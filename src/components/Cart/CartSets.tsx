// The cart's lines grouped by «Збери свій набір» sets (shared by the cart drawer and the checkout summary):
// - each set the buyer built is a calm card of its own (white, thin border, no tint) — «Набір «…»», «4 товари · −15%», its products
//   (one unit each at its regular price — the set's discount is one sum in the header; × takes one out),
//   a footer with what it saves (muted) and «Змінити» (the builder in edit mode: /bundle/<slug>?edit=<claim>, the same set is changed) and «Прибрати набір» (its units leave the cart);
// - a set that fell below the first tier (a product left the cart) is a dashed hint «ще N — і −X%» with «Доповнити»
//   and a × in its corner («не збирати»: the set goes, its products stay ordinary lines);
// - the other units stay ordinary lines (CartLine with `inSets`, so a line partly in a set shows only the rest);
// - a set made a gift shows «Подарунок» with the card text, and its packaging as the card's last row (one unit of
//   that line; more units stay an ordinary line; × drops the packaging, the set stays a gift); the card's sums
//   include it; «Прибрати набір» takes the packaging too;
// - gift lines last, under their own «Подарунок до замовлення» label (not counted in «Кошик (N)»).
// The sets come from the discounts engine's answer (CartPrice.sets: which line gave each unit and what it got off),
// so the cards always match the prices; before its first answer, from lib/bundles counted here (the cheapest line
// of each product). When the engine chose better discounts without the bundle, there are no cards.
// Uses lib/bundles (claims), the ecommerce plugin's useCart, CartLine/GiftLine from ./CartModal, lineImage from ./lines, next/image.
'use client'

import type { CartPrice } from '@/lib/discounts/cartPricing'
import type { BundleGroup, PartialSet } from '@/lib/bundles'

import { formatUAH } from '@/lib/currency'
import { removeClaim, removeFromClaim, setClaimGift } from '@/lib/bundles'
import { cn } from '@/utilities/cn'
import { useCart } from '@payloadcms/plugin-ecommerce/client/react'
import { Gift, Layers, Plus, X } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { useRef, useState } from 'react'

import { closeCartDrawer } from './cartDrawer'
import { CartLine, GiftLine, type LineProps } from './CartModal'
import { RemovedRow, useRemovedLines } from './RemovedLine'
import { lineImage, lineOptions } from './lines'

type Line = Omit<LineProps, 'priced' | 'inSets'>
type SetRow = { index: number; line: Line; price: number; after: number }
type SetCardData = { group: BundleGroup; rows: SetRow[]; wrap?: SetRow | null }

/** Each gift set takes one unit of its packaging line into its card (more units stay an ordinary line). */
function takeWraps(sets: SetCardData[], lines: Line[], taken: number[]) {
  for (const set of sets) {
    const id = set.group.gift?.wrap
    if (!id) continue
    const idx = lines.findIndex(
      (l, i) => l.product.id === id && !l.variant && (l.item.quantity || 0) - taken[i] > 0,
    )
    if (idx < 0) continue
    taken[idx]++
    set.wrap = { index: idx, line: lines[idx], price: lines[idx].price, after: lines[idx].price }
  }
  return sets
}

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
        products: rows.map((r) => ({
          product: r.line.product.id,
          variant: r.line.variant?.id ?? null,
          price: r.price,
        })),
        gift: groups.find((g) => g.claim === s.claim)?.gift,
      }
      return { group, rows } as SetCardData
    })
    return { sets: takeWraps(sets, lines, taken), taken }
  }
  const left = lines.map((l) => l.item.quantity || 0)
  const sets = groups.map((g) => {
    const rows: SetRow[] = []
    for (const { product, variant } of g.products) {
      const idx = lines
        .map((_, i) => i)
        .filter(
          (i) =>
            lines[i].product.id === product &&
            (variant === null || lines[i].variant?.id === variant) &&
            left[i] > 0,
        )
        .sort((a, b) => lines[a].price - lines[b].price)[0]
      if (idx === undefined) continue
      left[idx]--
      taken[idx]++
      const price = lines[idx].price
      rows.push({
        index: idx,
        line: lines[idx],
        price,
        after: Math.round((price * (100 - g.percent)) / 100),
      })
    }
    return { group: g, rows } as SetCardData
  })
  return { sets: takeWraps(sets, lines, taken), taken }
}

/** The cart's items: set cards, then ordinary lines, then gifts (as <li>s of the caller's list). `cards` (the drawer):
 * the lists themselves — the sets as cards of their own on the page, the rest in one white card under them (user
 * 2026-12-14: a set inside the order card was a frame in a frame); no white card when only sets are left. */
export function CartItems({
  lines,
  priced,
  groups,
  partial,
  cards,
}: {
  lines: Line[]
  priced: CartPrice | null
  groups: BundleGroup[]
  partial: PartialSet[]
  cards?: { label: string; className: string }
}) {
  const { sets, taken } = splitCart(lines, groups, priced)
  // Lines removed a moment ago: «Повернути» where they were (before the line that followed, else at the end)
  const { removed, pending } = useRemovedLines()
  const ids = new Set(lines.map((l) => String(l.item.id)))
  const before = (id: unknown) =>
    removed.filter((r) => r.beforeId === String(id)).map((r) => <RemovedRow key={r.key} row={r} />)
  const setItems = (
    <>
      {sets.map(({ group, rows, wrap }) => (
        <SetCard group={group} key={`set-${group.claim}`} rows={rows} wrap={wrap ?? null} />
      ))}
      {partial.map((s) => (
        <PartialHint key={`partial-${s.claim}`} set={s} />
      ))}
    </>
  )
  const rest = (
    <>
      {lines.map((line, i) => (
        <React.Fragment key={line.item.id ?? i}>
          {before(line.item.id)}
          {(line.item.quantity || 0) - taken[i] > 0 && !pending.includes(String(line.item.id)) ? (
            <CartLine {...line} inSets={taken[i]} priced={priced?.lines[i]} />
          ) : null}
        </React.Fragment>
      ))}
      {removed
        .filter((r) => !r.beforeId || !ids.has(r.beforeId))
        .map((r) => (
          <RemovedRow key={r.key} row={r} />
        ))}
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
      {priced?.gifts.map((g) => (
        <GiftLine gift={g} key={`gift-${g.product}-${g.variant ?? 0}`} />
      ))}
    </>
  )
  if (!cards)
    return (
      <>
        {setItems}
        {rest}
      </>
    )
  const hasRest =
    lines.some(
      (l, i) => (l.item.quantity || 0) - taken[i] > 0 && !pending.includes(String(l.item.id)),
    ) ||
    removed.length > 0 ||
    !!priced?.gifts.length
  return (
    <>
      {(sets.length > 0 || partial.length > 0) && (
        // The set cards' own <li> padding goes: the gap spaces them
        <ul
          aria-label="Набори в кошику"
          className={cn(
            'flex flex-col gap-3 [&>li]:border-b-0 [&>li]:py-0!',
            hasRest && 'mb-3',
            // a dashed hint first: room for its × (it sticks out of the card's corner)
            !sets.length && 'pt-2.5',
          )}
        >
          {setItems}
        </ul>
      )}
      {hasRest && (
        <ul aria-label={cards.label} className={cards.className}>
          {rest}
        </ul>
      )}
    </>
  )
}

function SetCard({
  group,
  rows,
  wrap,
}: {
  group: BundleGroup
  rows: SetRow[]
  wrap: SetRow | null
}) {
  const { decrementItem, isLoading } = useCart()
  const [busy, setBusy] = useState(false)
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
              {group.count} {group.count < 5 ? 'товари' : 'товарів'} у наборі · −{group.percent}%
            </p>
          </div>
          <span className="flex flex-col items-end leading-tight tabular-nums">
            <span className="text-[15px] font-semibold text-sale">
              {formatUAH(full - group.discount)}
            </span>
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
                  {image?.url && (
                    <Image alt="" className="object-cover" fill sizes="44px" src={image.url} />
                  )}
                </Link>
                <div className="min-w-0 flex-1">
                  <Link
                    className="line-clamp-2 text-sm leading-snug font-medium text-heading hover:text-primary"
                    href={href}
                  >
                    {r.line.product.title}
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
            Економія {formatUAH(group.discount)}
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

function PartialHint({ set }: { set: PartialSet }) {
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
              {'\u00a0— і\u00a0'}−{set.percent}%{'\u00a0'}на набір.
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
