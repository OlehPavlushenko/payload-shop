// The quick filter row above the catalogue grid: the popular values of the groups marked «у швидких чіпах» in the
// manager's setup (price ranges, «В наявності», «Зі знижкою», 4★, the three commonest «Бренд» / «Для чого» / …
// values of the page) as one-tap pills, led by the other chosen filters (×) and «Скинути все». The row's chips and
// their order come from the page with nothing chosen, so a tap never reorders it; phones scroll it sideways, desktops
// wrap it. useQuickChips also tells ActiveChips (./ProductFilters) that the chosen filters live here. Uses
// ./filtersState, ./useCounts, ./filterEntries (chipsOf, OPTIONS, isList), ./PriceRange pricePresets, lib/filters,
// lib/filterConfig, lib/productFilters and lucide-react.
'use client'

import { X } from 'lucide-react'
import React, { useEffect, useRef } from 'react'

import { DEFAULT_FILTERS } from '@/lib/filterConfig'
import { EMPTY_SELECTION as EMPTY } from '@/lib/filters'
import { activeFilterCount } from '@/lib/productFilters'
import { cn } from '@/utilities/cn'

import { chipsOf, isList, OPTIONS } from './filterEntries'
import { type Sel, NO_DATA, useFilters } from './filtersState'
import { pricePresets } from './PriceRange'
import { useCounts } from './useCounts'

/** A one-tap chip; `chip` is its key among the «Ви обрали» chips (filterEntries chipsOf) while it is on. */
type Q = { key: string; label: string; on: boolean; next: Sel; chip: string }
const CHIP_PREFIX: Record<string, string> = {
  brand: 'b',
  category: 'c',
  form: 'f',
  purpose: 'p',
  features: 'x',
}

/** The quick chips for the selection. Which chips and in what order comes from the page with nothing chosen, so a
 * tap never reorders or swaps the row under the finger; the selection only marks them (any other chosen filter is
 * appended at the row's end by QuickChips). */
export function useQuickChips(s: Sel): Q[] {
  const ctx = useFilters()
  const c = useCounts(ctx?.data ?? NO_DATA, EMPTY)
  if (!ctx) return []
  const { data } = ctx
  const config = data.config ?? DEFAULT_FILTERS
  const chips: Q[] = []
  for (const g of config.groups) {
    if (!g.quick) continue
    if (g.source === 'price') {
      for (const p of pricePresets(c.allPrices)) {
        const on = s.min === p.min && s.max === p.max
        chips.push({
          key: 'p-' + p.label,
          label: p.label,
          on,
          chip: 'price',
          next: on ? { ...s, min: undefined, max: undefined } : { ...s, min: p.min, max: p.max },
        })
      }
    } else if (g.source === 'stock' || g.source === 'sale') {
      const on = g.source === 'stock' ? s.inStock : s.sale
      const n = g.source === 'stock' ? c.stock : c.sale
      if (on || (n > 0 && n < c.total))
        chips.push({
          key: g.source,
          label: g.label,
          on,
          chip: g.source,
          next: g.source === 'stock' ? { ...s, inStock: !on } : { ...s, sale: !on },
        })
    } else if (g.source === 'rating') {
      if (c.anyRated)
        chips.push({
          key: 'r',
          label: '4★ і вище',
          on: s.rating === 4,
          chip: 'rating',
          next: { ...s, rating: s.rating === 4 ? undefined : 4 },
        })
    } else if (isList(g.source)) {
      const src = g.source
      const options = OPTIONS[src](data) ?? []
      // The three most common values of the page (they narrow it)
      const ranked = options
        .map((o) => ({ ...o, n: c[src].get(o.value) ?? 0, on: s[src].includes(o.value) }))
        .filter((o) => o.n > 0 && o.n < c.total)
        .sort((a, b) => b.n - a.n)
      for (const o of ranked.slice(0, 3)) {
        chips.push({
          key: src + '-' + o.value,
          label: o.label,
          on: o.on,
          chip: `${CHIP_PREFIX[src]}-${o.value}`,
          next: { ...s, [src]: o.on ? s[src].filter((x) => x !== o.value) : [...s[src], o.value] },
        })
      }
    }
  }
  return chips
}

/** One row of one-tap filters above the grid: the other chosen filters (with ×) and «Скинути все» first, then the
 * popular values of the groups marked «у швидких чіпах» — one row, so choosing a filter never adds a row that pushes
 * the grid down. */
export function QuickChips({ className }: { className?: string }) {
  const ctx = useFilters()
  const chips = useQuickChips(ctx?.live ?? EMPTY)
  const on = new Set(chips.filter((q) => q.on).map((q) => q.chip))
  const extra = ctx && chips.length ? chipsOf(ctx.live, ctx.data).filter((c) => !on.has(c.key)) : []
  // A chip just chosen scrolls into view inside the row (the row itself never reorders)
  const row = useRef<HTMLUListElement>(null)
  const onKeys = chips
    .filter((q) => q.on)
    .map((q) => q.key)
    .join(',')
  useEffect(() => {
    if (!onKeys) return
    row.current
      ?.querySelector('[aria-pressed=true]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
  }, [onKeys])
  // Filters chosen in the sheet lead the row: back to its start so they show (they hid past the right edge)
  const extraKeys = extra.map((c) => c.key).join(',')
  useEffect(() => {
    if (extraKeys) row.current?.scrollTo({ left: 0, behavior: 'smooth' })
  }, [extraKeys])
  if (!ctx || !chips.length) return null
  const { go } = ctx
  return (
    <ul
      data-filter-ui=""
      ref={row}
      aria-label="Швидкі фільтри"
      className={cn(
        // Phones scroll the row sideways, out to the screen edge; desktops wrap it (a mouse can't swipe)
        '-mx-[clamp(1rem,4vw,3rem)] mb-4 flex gap-2 overflow-x-auto px-[clamp(1rem,4vw,3rem)] pb-1 scrollbar-none lg:-mx-1 lg:flex-wrap lg:overflow-visible lg:px-1',
        className,
      )}
    >
      {extra.map((c) => (
        <li className="shrink-0" key={c.key}>
          <button
            aria-label={`Прибрати фільтр «${c.label}»`}
            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-heading bg-heading px-3.5 text-sm whitespace-nowrap text-background lg:h-9"
            onClick={() => go(c.next)}
            type="button"
          >
            {c.label}
            <X aria-hidden className="size-3.5" />
          </button>
        </li>
      ))}
      {activeFilterCount(ctx.live) > 1 && (
        <li className="shrink-0">
          <button
            className="h-10 px-1.5 text-sm font-medium whitespace-nowrap text-primary underline-offset-4 hover:underline lg:h-9"
            onClick={() => go({ ...EMPTY })}
            type="button"
          >
            Скинути все
          </button>
        </li>
      )}
      {chips.map((q) => (
        <li className="shrink-0" key={q.key}>
          <button
            aria-pressed={q.on}
            className={cn(
              'inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap transition-colors lg:h-9',
              q.on
                ? 'border-heading bg-heading text-background'
                : 'bg-card text-heading hover:border-heading',
            )}
            onClick={() => go(q.next)}
            type="button"
          >
            {q.label}
            {q.on && <X aria-hidden className="size-3.5" />}
          </button>
        </li>
      ))}
    </ul>
  )
}
