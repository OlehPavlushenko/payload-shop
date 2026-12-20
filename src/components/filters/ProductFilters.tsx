// Product filters of the catalogue (/shop, /catalog/<slug>, /brands/<slug>) and the search page, like good UA
// and Shopify stores (Rozetka, Makeup, Dawn/Prestige):
// - FiltersProvider: the selection lives in the URL (shareable, «Назад» works; lib/productFilters format plus the
//   search page's ?category=), changes go there with router.push({ scroll: false }) and back to page 1; a
//   pending flag dims the grid meanwhile. Counts are computed in the browser over the page's products (a compact
//   list from the server; a big catalogue sends the counts instead and the rest come from /next/catalog/facets), each group against all the other chosen filters (so the groups are linked): an option
//   shows how many products it would leave; options that would leave nothing, or change nothing (every product
//   shown already has it, e.g. «В наявності» when all are in stock), hide, and a group with nothing left hides.
// - FilterSidebar (desktop, left column): every change applies at once and the column never rebuilds under the
//   cursor (the chosen filters show above the grid); groups fold, long lists show 6 + «Показати ще».
// - FilterButton (phones and tablets): «Фільтри (N)» opens a bottom sheet with the same groups on a draft, a
//   sticky footer «Скинути» + «Показати N товарів».
// - FilterBar (desktop, layout «рядок зверху» in the setup): the same groups as buttons with dropdowns above a
//   full-width grid, switches as pills; useFilterLayout() tells the results which layout to draw.
// - QuickChips: the popular values of the groups marked «у швидких чіпах» (price ranges, «Зі знижкою», top
//   «Для чого»…) as one row above the grid, a one-tap filter on every screen; the other chosen filters (×) and
//   «Скинути все» lead the same row, so a choice never adds a row above the grid.
// - ActiveChips: the applied filters as a row of their own above the grid — only when there is no quick row.
// Which groups show, in what order and how (checkboxes, chips, tiles, switches, stars, the price slider with a
// histogram) comes from the manager's setup (lib/filterConfig; drawn by ./FilterGroups). The matching, the URL and
// the counts are lib/filters. Parts: filtersState (context, provider), useCounts, filterEntries (groups, chips,
// Panel), FilterBar. Uses next/navigation, components/ui/sheet, lib/productFilters.
'use client'

import { SlidersHorizontal, X } from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'

import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { pluralUk } from '@/lib/plural'
import { EMPTY_SELECTION as EMPTY } from '@/lib/filters'
import { activeFilterCount } from '@/lib/productFilters'
import { cn } from '@/utilities/cn'

import { DEFAULT_FILTERS } from '@/lib/filterConfig'

import { pricePresets } from './PriceRange'

import { type Sel, NO_DATA, NOUN, useFilters } from './filtersState'
import { useCounts } from './useCounts'
import { chipsOf, ChipList, OPTIONS, isList, Panel } from './filterEntries'

export { FiltersProvider, useFiltersPending, type FiltersData } from './filtersState'
export { FilterBar, useFilterLayout } from './FilterBar'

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
function useQuickChips(s: Sel): Q[] {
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
        // Phones scroll the row sideways; desktops wrap it (a mouse can't swipe)
        '-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-none lg:flex-wrap lg:overflow-visible',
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

/** Desktop: the left column; every change applies at once. */
export function FilterSidebar() {
  const ctx = useFilters()
  // One page scroll, no inner scrollbar: the column moves with the page until its end is in view, then stays
  // (a column taller than the screen sticks by its bottom, a shorter one by its top under the header)
  const box = useRef<HTMLElement>(null)
  const [top, setTop] = useState(24)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const place = () => {
      const header =
        parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sticky-top')) ||
        24
      setTop(Math.min(header, window.innerHeight - el.offsetHeight - 16))
    }
    place()
    const size = new ResizeObserver(place)
    size.observe(el)
    // The header showing / hiding changes --sticky-top on <html>
    const header = new MutationObserver(place)
    header.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
    window.addEventListener('resize', place)
    return () => {
      size.disconnect()
      header.disconnect()
      window.removeEventListener('resize', place)
    }
  }, [])
  if (!ctx) return null
  const { live, go, data } = ctx
  return (
    <aside
      aria-label="Фільтри"
      // The floating gift button (bottom-left) steps aside instead of covering the filters (utilities/useFloatingLift)
      data-floating-avoid=""
      data-filter-ui=""
      data-filter-column=""
      // No animated `top`: the column changing height slid it under the pointer for 300 ms after a click
      className="hidden lg:sticky lg:block"
      ref={box}
      style={{ top }}
    >
      <div className="flex min-h-8 items-center gap-2 pb-2 text-sm font-semibold tracking-[0.06em] text-heading uppercase">
        <SlidersHorizontal aria-hidden className="size-4" />
        Фільтри
      </div>
      {/* The groups and options of the page with nothing chosen stay put (zeros greyed) until «Скинути все»; the
          chosen filters are chips above the grid (ActiveChips), so a click never moves the column under the pointer */}
      <Panel data={data} keep={EMPTY} s={live} set={go} />
    </aside>
  )
}

/** Phones and tablets: «Фільтри (N)» and the bottom sheet working on a draft. */
export function FilterButton() {
  const ctx = useFilters()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Sel>(ctx?.applied ?? EMPTY)
  const c = useCounts(ctx?.data ?? NO_DATA, draft)
  if (!ctx) return null
  const { applied, go, data } = ctx
  const n = activeFilterCount(applied)
  const noun = data.noun ?? NOUN
  const onOpenChange = (v: boolean) => {
    if (v) setDraft(applied)
    setOpen(v)
  }
  return (
    <Sheet onOpenChange={onOpenChange} open={open}>
      <button
        className={cn(
          'inline-flex h-10 items-center gap-2 rounded-(--btn-radius) border bg-card px-3.5 text-sm font-medium text-heading hover:border-primary hover:text-primary lg:hidden',
          n > 0 && 'border-primary',
        )}
        onClick={() => onOpenChange(true)}
        type="button"
      >
        <SlidersHorizontal aria-hidden className="size-4" />
        Фільтри
        <span
          className={cn(
            'grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px] font-semibold',
            n > 0 ? 'bg-primary text-primary-foreground' : 'invisible',
          )}
        >
          {n || 0}
        </span>
      </button>
      {/* A fixed height: groups that stop mattering after a tap hide, and a shrinking sheet slid the list under the finger */}
      <SheetContent className="h-[88dvh] gap-0 rounded-t-2xl p-0" data-filter-ui="" side="bottom">
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-border" aria-hidden />
        <div className="flex items-center gap-2 border-b px-5 pt-2 pb-3 pr-12">
          <SheetTitle className="text-base font-semibold text-heading">Фільтри</SheetTitle>
          <SheetDescription className="sr-only">
            Оберіть властивості товарів, щоб звузити список.
          </SheetDescription>
        </div>
        {/* The chosen filters: one row that is always there and scrolls sideways — when it appeared on the first tap,
            the list moved 56 px and the option slid from under the finger */}
        <div className="flex h-14 shrink-0 items-center border-b px-5">
          {chipsOf(draft, data).length > 0 ? (
            <ChipList
              chips={chipsOf(draft, data)}
              className="-mx-5 flex-nowrap overflow-x-auto px-5 whitespace-nowrap scrollbar-none"
              onPick={setDraft}
              onReset={() => setDraft({ ...EMPTY })}
            />
          ) : (
            <p className="text-[13px] text-muted-foreground">
              Нічого не обрано — позначте, що вам потрібно
            </p>
          )}
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">
          <Panel data={data} keep={applied} s={draft} set={setDraft} />
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-3 border-t bg-background px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            className="h-11 rounded-(--btn-radius) border px-4 text-sm font-medium text-heading hover:border-heading hover:bg-muted disabled:opacity-50"
            disabled={activeFilterCount(draft) === 0}
            onClick={() => setDraft({ ...EMPTY })}
            type="button"
          >
            Скинути
          </button>
          <button
            className="h-11 rounded-(--btn-radius) bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60"
            disabled={c.total === 0}
            onClick={() => {
              go(draft)
              setOpen(false)
            }}
            type="button"
          >
            {c.total === 0 ? 'Немає товарів' : `Показати ${c.total} ${pluralUk(c.total, noun)}`}
          </button>
        </div>
      </SheetContent>
    </Sheet>
  )
}

/** The applied filters above the grid (the desktop column keeps its groups still and shows no chips). `inline`: in
 * the desktop top bar beside «N результатів» (the search page has no quick row, and a row of its own pushed the grid
 * down 56 px at every pick) — one line that scrolls sideways and fades at the right, so many chips never grow the bar;
 * otherwise a row of their own — phones, tablets, and desktops with the top filter bar. */
export function ActiveChips({
  inline = false,
  className,
}: {
  inline?: boolean
  className?: string
}) {
  const ctx = useFilters()
  // With a quick row the chosen filters live in it (QuickChips): no second row
  const quick = useQuickChips(ctx?.live ?? EMPTY).length > 0
  if (!ctx || quick) return null
  const chips = chipsOf(ctx.live, ctx.data)
  if (!chips.length) return null
  const list = (
    <ChipList
      chips={chips}
      className={
        inline
          ? 'min-w-0 flex-nowrap overflow-x-auto pr-6 scrollbar-none [mask-image:linear-gradient(to_right,#000_calc(100%-24px),transparent)]'
          : undefined
      }
      onPick={ctx.go}
      onReset={() => ctx.go({ ...EMPTY })}
    />
  )
  if (inline)
    return (
      <div className={cn('min-w-0 flex-1', className)} data-filter-ui="">
        {list}
      </div>
    )
  return (
    <div className={cn('mb-4', className)} data-filter-ui="">
      {list}
    </div>
  )
}

/** «Скинути все» beside «N товарів» under the top bar (a row that is always there: appearing moves nothing). */
export function ResetFilters({ className }: { className?: string }) {
  const ctx = useFilters()
  if (!ctx || activeFilterCount(ctx.live) === 0) return null
  return (
    <button
      className={cn(
        'px-1 text-sm font-medium text-primary underline-offset-4 hover:underline',
        className,
      )}
      onClick={() => ctx.go({ ...EMPTY })}
      type="button"
    >
      Скинути все
    </button>
  )
}

/** «N товарів» that follows the sidebar at once (the server count lags until the page loads). */
export function useLiveTotal(fallback: number) {
  const ctx = useFilters()
  const c = useCounts(ctx?.data ?? NO_DATA, ctx?.live ?? EMPTY)
  return ctx ? c.total : fallback
}
