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
// The set cards and the partial-set hint are ./CartSetCard. Uses lib/bundles, the ecommerce plugin's useCart,
// CartLine / GiftLine from ./CartLine.
'use client'

import type { CartPrice } from '@/lib/discounts/cartPricing'
import type { BundleGroup, PartialSet } from '@/lib/bundles'

import { pluralUk } from '@/lib/plural'
import { cn } from '@/utilities/cn'
import { Gift } from 'lucide-react'
import React from 'react'

import { CartLine, GiftLine } from './CartLine'
import { type Line, PartialHint, SetCard, type SetRow } from './CartSetCard'
import { RemovedRow, useRemovedLines } from './RemovedLine'

type SetCardData = { group: BundleGroup; rows: SetRow[]; wrap?: SetRow | null; why?: string }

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

/** What each unit of a line in a set without a discount costs after the line's other discounts (a sale, «Більше —
 * вигідніше»): an even share in whole hryvnias; the units left outside take the remainder, so card + line = total. */
function plainShares(lines: Line[], priced: CartPrice) {
  const paid = lines.map(() => ({ units: 0, sum: 0 }))
  for (const s of priced.sets ?? [])
    if (s.percent > 0)
      for (const x of s.lines)
        if (lines[x.index] && x.amount > 0) {
          paid[x.index].units++
          paid[x.index].sum += lines[x.index].price - x.amount
        }
  const given = lines.map(() => 0)
  return (i: number) => {
    const units = (lines[i].item.quantity || 0) - paid[i].units
    const total = (priced.lines[i]?.total ?? lines[i].price * units + paid[i].sum) - paid[i].sum
    const upTo = (n: number) => (n >= units ? total : Math.round((total * n) / units / 100) * 100)
    return upTo(++given[i]) - upTo(given[i] - 1)
  }
}

/** Split the cart into set cards and the units left as ordinary lines. */
export function splitCart(lines: Line[], groups: BundleGroup[], priced: CartPrice | null) {
  const taken = lines.map(() => 0)
  // The engine's answer has the last word
  if (priced) {
    const share = plainShares(lines, priced)
    const sets = (priced.sets ?? []).map((s) => {
      const rows: SetRow[] = s.lines
        .filter((x) => lines[x.index])
        .map((x) => {
          taken[x.index]++
          const price = lines[x.index].price
          return {
            index: x.index,
            line: lines[x.index],
            price,
            // Nothing from the set: an old price, or another discount took the unit
            after: x.amount > 0 ? price - x.amount : share(x.index),
          }
        })
      const discount = rows.reduce((sum, r) => sum + r.price - r.after, 0)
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
      // Loose goods that lifted the set: why it is −11% with 5 things in it
      const beside = s.beside ?? 0
      const why =
        beside > 0
          ? `і ще ${beside} ${pluralUk(beside, ['товар', 'товари', 'товарів'])} поруч: разом ${s.count}`
          : undefined
      return { group, rows, why } as SetCardData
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
  // What the set cards already show of each line's total
  const inCards = lines.map((_, i) =>
    sets
      .flatMap((s) => [...s.rows, ...(s.wrap ? [s.wrap] : [])])
      .reduce((sum, r) => sum + (r.index === i ? r.after : 0), 0),
  )
  // A set the engine counted is a card, not also a «ще N» hint
  // (goods that count without a set too have their own hint: CartPrice.setHints)
  const hints = partial.filter((p) => !p.counted && !priced?.sets?.some((s) => s.claim === p.claim))
  // Lines removed a moment ago: «Повернути» where they were (before the line that followed, else at the end)
  const { removed, pending } = useRemovedLines()
  const ids = new Set(lines.map((l) => String(l.item.id)))
  const before = (id: unknown) =>
    removed.filter((r) => r.beforeId === String(id)).map((r) => <RemovedRow key={r.key} row={r} />)
  const setItems = (
    <>
      {sets.map(({ group, rows, wrap, why }) => (
        <SetCard
          group={group}
          key={`set-${group.claim}`}
          rows={rows}
          why={why}
          wrap={wrap ?? null}
        />
      ))}
      {hints.map((s) => (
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
            <CartLine
              {...line}
              inSets={taken[i]}
              inSetsTotal={inCards[i]}
              priced={priced?.lines[i]}
            />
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
        // data-label: a heading row, not an item; data-gift: always shown (the checkout's «Показати ще N» skips both)
        <li
          className="flex items-center gap-2 pt-4 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase"
          data-gift=""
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
      {(sets.length > 0 || hints.length > 0) && (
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
