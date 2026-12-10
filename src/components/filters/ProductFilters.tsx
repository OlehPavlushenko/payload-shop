// Product filters of the catalogue (/shop, /catalog/<slug>, /brands/<slug>) and the search page, like good UA
// and Shopify stores (Rozetka, Makeup, Dawn/Prestige):
// - FiltersProvider: the selection lives in the URL (shareable, «Назад» works; lib/productFilters format plus the
//   search page's ?category=), changes go there with router.push({ scroll: false }) and back to page 1; a
//   pending flag dims the grid meanwhile. Counts are computed in the browser over the page's products (a compact
//   list from the server; a big catalogue sends the counts instead and the rest come from /next/catalog/facets), each group against all the other chosen filters (so the groups are linked): an option
//   shows how many products it would leave; options that would leave nothing, or change nothing (every product
//   shown already has it, e.g. «В наявності» when all are in stock), hide, and a group with nothing left hides.
// - FilterSidebar (desktop, left column): every change applies at once; «Ви обрали» chips with × and «Скинути
//   все» on top, so the grid never moves; groups fold, long lists show 6 + «Показати ще».
// - FilterButton (phones and tablets): «Фільтри (N)» opens a bottom sheet with the same groups on a draft, a
//   sticky footer «Скинути» + «Показати N товарів».
// - FilterBar (desktop, layout «рядок зверху» in the setup): the same groups as buttons with dropdowns above a
//   full-width grid, switches as pills; useFilterLayout() tells the results which layout to draw.
// - ActiveChips: the applied filters above the grid on phones (on desktop they are in the sidebar).
// - QuickChips: the popular values of the groups marked «у швидких чіпах» (price ranges, «Зі знижкою», top
//   «Для чого»…) as one row above the grid, a one-tap filter on every screen.
// Which groups show, in what order and how (checkboxes, chips, tiles, switches, stars, the price slider with a
// histogram) comes from the manager's setup (lib/filterConfig; drawn by ./FilterGroups). The matching, the URL and
// the counts are lib/filters. Uses next/navigation, components/ui/sheet, lib/productFilters.
'use client'

import { ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react'

import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { pluralUk } from '@/lib/plural'
import {
  countFacets,
  EMPTY_SELECTION as EMPTY,
  fromFacetCounts,
  selectionFrom,
  toQuery,
  typeOf,
  type Counts,
  type FacetCounts,
  type FacetProduct,
  type ListGroup,
} from '@/lib/filters'
import {
  activeFilterCount,
  FEATURE_OPTIONS,
  FORM_OPTIONS,
  PURPOSE_OPTIONS,
  type FilterSelection,
  type Option,
} from '@/lib/productFilters'
import { cn } from '@/utilities/cn'

import { DEFAULT_FILTERS, type FilterConfig } from '@/lib/filterConfig'
import type { VariantOpt } from '@/lib/variantFacets.server'

import {
  BareGroups,
  CheckRow,
  Group,
  ListGroupView,
  PriceGroup,
  shownOptions,
  StarsGroup,
  SwitchRow,
  type Opt,
} from './FilterGroups'
import { pricePresets } from './PriceRange'

export type FiltersData = {
  /** The compact product list: counts are computed in the browser. */
  products?: FacetProduct[]
  /** A big catalogue instead: the counts for the URL's selection, and where to ask for others. */
  counts?: FacetCounts
  /** The selection `counts` were made for (lib/filters toQuery on an empty base). */
  countsFor?: string
  countsUrl?: string
  brands: Option[]
  /** A brand's own page: no brand group. */
  hideBrand?: boolean
  /** Search page: a «Категорія» group (?category=). */
  categories?: Option[]
  /** «товар» words for the counts (search says «результат»). */
  noun?: [string, string, string]
  /** The manager's setup (Налаштування → Фільтри каталогу); defaults without it. */
  config?: FilterConfig
  /** Variant option values found among these products (lib/variantFacets). */
  variantOptions?: VariantOpt[]
}

type Sel = FilterSelection
const NO_DATA: FiltersData = { products: [], brands: [] }
const NOUN: [string, string, string] = ['товар', 'товари', 'товарів']

// ── Shared state ────────────────────────────────────────────────────────────────────────────────────
type Ctx = {
  data: FiltersData
  applied: Sel
  /** The sidebar's selection: the applied one, ahead of the URL while it loads. */
  live: Sel
  go: (s: Sel) => void
  pending: boolean
}
const FiltersContext = createContext<Ctx | null>(null)
const useFilters = () => useContext(FiltersContext)

/** Whether the grid is waiting for a filter change (to dim it). */
export const useFiltersPending = () => useFilters()?.pending ?? false

export function FiltersProvider({
  data,
  children,
}: {
  data: FiltersData
  children: React.ReactNode
}) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const key = searchParams.toString()
  const withCategory = !!data.categories
  const applied = useMemo(
    () => selectionFrom(new URLSearchParams(key), withCategory),
    [key, withCategory],
  )
  const [live, setLive] = useState(applied)
  // A new URL selection replaces the sidebar's (adjusted while rendering, not in an effect)
  const [liveFor, setLiveFor] = useState(applied)
  if (liveFor !== applied) {
    setLiveFor(applied)
    setLive(applied)
  }
  const [pending, startTransition] = useTransition()

  const go = (s: Sel) => {
    setLive(s)
    const qs = toQuery(new URLSearchParams(key), s)
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false }))
  }

  return (
    <FiltersContext.Provider value={{ data, applied, live, go, pending }}>
      {children}
    </FiltersContext.Provider>
  )
}

// ── Counts and chips ────────────────────────────────────────────────────────────────────────────────
/** Server counts already asked for, by query (a big catalogue; shared by the column, the sheet and the total). */
const asked = new Map<string, Promise<Counts | null>>()
function askCounts(url: string): Promise<Counts | null> {
  let p = asked.get(url)
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((j: FacetCounts | null) => (j ? fromFacetCounts(j) : null))
      .catch(() => null)
    if (asked.size > 60) asked.clear()
    asked.set(url, p)
    p.then((c) => c === null && asked.delete(url))
  }
  return p
}

/** The counts under this selection, recounted when it changes: in the browser over the compact product list, or
 * (a big catalogue) the server's — the page's own for the URL's selection, else asked from countsUrl; the last
 * counts stay on screen until the new ones come (nothing jumps). */
function useCounts(data: FiltersData, s: Sel): Counts {
  const local = useMemo(
    () => (data.products ? countFacets(data.products, s) : null),
    [data.products, s],
  )
  const own = useMemo(() => (data.counts ? fromFacetCounts(data.counts) : null), [data.counts])
  const query = toQuery(new URLSearchParams(), s)
  const mine = !local && own && query === (data.countsFor ?? '')
  const url =
    !local && !mine && data.countsUrl ? `${data.countsUrl}${query ? '&' + query : ''}` : null
  const [got, setGot] = useState<{ url: string; counts: Counts } | null>(null)
  useEffect(() => {
    if (!url) return
    let on = true
    const t = setTimeout(() => {
      askCounts(url).then((c) => {
        if (on && c) setGot({ url, counts: c })
      })
    }, 120)
    return () => {
      on = false
      clearTimeout(t)
    }
  }, [url])
  if (local) return local
  if (mine) return own
  if (got && got.url === url) return got.counts
  return got?.counts ?? own ?? countFacets([], s)
}

type Chip = { key: string; label: string; next: Sel }
function chipsOf(s: Sel, data: FiltersData): Chip[] {
  const name = (options: Option[] | undefined, v: string) =>
    options?.find((o) => o.value === v)?.label ?? v
  const drop = (g: ListGroup, v: string): Sel => ({ ...s, [g]: s[g].filter((x) => x !== v) })
  return [
    ...(s.min != null || s.max != null
      ? [
          {
            key: 'price',
            label:
              s.min != null && s.max != null
                ? `${s.min}–${s.max} ₴`
                : s.min != null
                  ? `від ${s.min} ₴`
                  : `до ${s.max} ₴`,
            next: { ...s, min: undefined, max: undefined },
          },
        ]
      : []),
    ...(s.inStock ? [{ key: 'stock', label: 'В наявності', next: { ...s, inStock: false } }] : []),
    ...(s.sale ? [{ key: 'sale', label: 'Зі знижкою', next: { ...s, sale: false } }] : []),
    ...(s.rating
      ? [{ key: 'rating', label: `Від ${s.rating}★`, next: { ...s, rating: undefined } }]
      : []),
    ...s.brand.map((v) => ({ key: `b-${v}`, label: name(data.brands, v), next: drop('brand', v) })),
    ...s.category.map((v) => ({
      key: `c-${v}`,
      label: name(data.categories, v),
      next: drop('category', v),
    })),
    ...s.form.map((v) => ({ key: `f-${v}`, label: name(FORM_OPTIONS, v), next: drop('form', v) })),
    ...s.purpose.map((v) => ({
      key: `p-${v}`,
      label: name(PURPOSE_OPTIONS, v),
      next: drop('purpose', v),
    })),
    ...s.features.map((v) => ({
      key: `x-${v}`,
      label: name(FEATURE_OPTIONS, v),
      next: drop('features', v),
    })),
    ...s.opt.map((v) => ({
      key: `o-${v}`,
      label:
        data.variantOptions?.find((o) => `${o.type}:${o.value}` === v)?.label ?? v.split(':')[1],
      next: { ...s, opt: s.opt.filter((x) => x !== v) },
    })),
  ]
}

function ChipList({
  chips,
  onPick,
  onReset,
  className,
}: {
  chips: Chip[]
  onPick: (s: Sel) => void
  onReset: () => void
  className?: string
}) {
  return (
    <ul className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {chips.map((c) => (
        <li className="shrink-0" key={c.key}>
          <button
            aria-label={`Прибрати фільтр «${c.label}»`}
            className="inline-flex h-8 items-center gap-1 rounded-full border bg-card pr-2 pl-3 text-[13px] text-heading transition-colors hover:border-heading"
            onClick={() => onPick(c.next)}
            type="button"
          >
            {c.label}
            <X aria-hidden className="size-3.5 text-muted-foreground" />
          </button>
        </li>
      ))}
      <li className="shrink-0">
        <button
          className="h-8 px-1.5 text-[13px] font-medium text-primary underline-offset-4 hover:underline"
          onClick={onReset}
          type="button"
        >
          Скинути все
        </button>
      </li>
    </ul>
  )
}

// ── The groups (shared by the sidebar and the sheet) ────────────────────────────────────────────────
const OPTIONS: Record<ListGroup, (d: FiltersData) => Option[] | undefined> = {
  brand: (d) => (d.hideBrand ? undefined : d.brands),
  category: (d) => d.categories,
  form: () => FORM_OPTIONS,
  purpose: () => PURPOSE_OPTIONS,
  features: () => FEATURE_OPTIONS,
}
const isList = (src: string): src is ListGroup => src in OPTIONS

/** One group as the bar and the column see it: a yes / no switch, or a group with a body. */
type Entry =
  | {
      kind: 'switch'
      key: string
      label: string
      on: boolean
      count: number
      flip: () => void
      display: string
    }
  | {
      kind: 'group'
      key: string
      label: string
      chosen: number
      node: React.ReactNode
      display: string
    }

/** The groups to show under this selection, in the manager's order (nothing that would show empty). */
/** `keep` (the phone sheet): the choice when the sheet opened — groups and options shown then stay while it is open
 *  (counts follow the current choice), so a tap never removes what is above the finger and the list doesn't jump. */
function useEntries(s: Sel, set: (s: Sel) => void, data: FiltersData, keep?: Sel): Entry[] {
  const c = useCounts(data, s)
  const k = useCounts(data, keep ?? s)
  // Options shown now or when the sheet opened, with the current counts
  const union = (now: Opt[], then: Opt[], options: { value: string }[]) => {
    if (!keep) return now
    const seen = new Set([...now, ...then].map((o) => o.value))
    const byNow = new Map(now.map((o) => [o.value, o]))
    const byThen = new Map(then.map((o) => [o.value, o]))
    return options
      .filter((o) => seen.has(o.value))
      .map((o) => byNow.get(o.value) ?? { ...byThen.get(o.value)!, count: 0, chosen: false })
  }
  const config = data.config ?? DEFAULT_FILTERS
  const toggle = (g: ListGroup, v: string) =>
    set({ ...s, [g]: s[g].includes(v) ? s[g].filter((x) => x !== v) : [...s[g], v] })
  // A yes / no filter is worth showing when chosen or when it narrows the list
  const useful = (count: number, chosen: boolean) => chosen || (count > 0 && count < c.total)
  const usefulThen = (count: number) => !!keep && count > 0 && count < k.total
  const out: Entry[] = []
  for (const g of config.groups) {
    if (g.source === 'stock' || g.source === 'sale') {
      const on = g.source === 'stock' ? s.inStock : s.sale
      const n = g.source === 'stock' ? c.stock : c.sale
      if (!useful(n, on) && !usefulThen(g.source === 'stock' ? k.stock : k.sale)) continue
      const flip = () =>
        set(g.source === 'stock' ? { ...s, inStock: !s.inStock } : { ...s, sale: !s.sale })
      out.push({
        kind: 'switch',
        key: g.source,
        label: g.label,
        on,
        count: n,
        flip,
        display: g.display,
      })
    } else if (g.source === 'price') {
      out.push({
        kind: 'group',
        key: 'price',
        label: g.label,
        chosen: s.min != null || s.max != null ? 1 : 0,
        node:
          keep && c.ceil <= c.floor ? (
            <PriceGroup cfg={g} ceil={k.ceil} floor={k.floor} prices={k.prices} s={s} set={set} />
          ) : (
            <PriceGroup cfg={g} ceil={c.ceil} floor={c.floor} prices={c.prices} s={s} set={set} />
          ),
        display: 'slider',
      })
    } else if (g.source === 'rating') {
      if (c.anyRated)
        out.push({
          kind: 'group',
          key: 'rating',
          label: g.label,
          chosen: s.rating ? 1 : 0,
          node: <StarsGroup cfg={g} counts={{ r4: c.rating4, r3: c.rating3 }} s={s} set={set} />,
          display: 'stars',
        })
    } else if (g.source === 'variant' && g.variantType) {
      const type = g.variantType
      const options = (data.variantOptions ?? [])
        .filter((o) => o.type === type)
        .map((o) => ({ value: o.value, label: o.label, swatch: o.swatch }))
      const chosen = s.opt.filter((o) => typeOf(o) === type).map((o) => o.slice(type.length + 1))
      const opts = union(
        shownOptions(options, c.variant(type), c.variantBase(type), chosen, c.total, config.zero),
        keep
          ? shownOptions(options, k.variant(type), k.variantBase(type), [], k.total, config.zero)
          : [],
        options,
      )
      if (!opts.length) continue
      const flip = (v: string) => {
        const key = `${type}:${v}`
        set({ ...s, opt: s.opt.includes(key) ? s.opt.filter((x) => x !== key) : [...s.opt, key] })
      }
      out.push({
        kind: 'group',
        key: `variant:${type}`,
        label: g.label,
        chosen: chosen.length,
        node: <ListGroupView cfg={g} chosenCount={chosen.length} onToggle={flip} opts={opts} />,
        display: g.display,
      })
    } else if (isList(g.source)) {
      const src = g.source
      const options = OPTIONS[src](data)
      if (!options) continue
      const opts = union(
        shownOptions(options, c[src], c.base[src], s[src], c.total, config.zero),
        keep ? shownOptions(options, k[src], k.base[src], keep[src], k.total, config.zero) : [],
        options,
      )
      if (!opts.length) continue
      out.push({
        kind: 'group',
        key: src,
        label: g.label,
        chosen: s[src].length,
        node: (
          <ListGroupView
            cfg={g}
            chosenCount={s[src].length}
            onToggle={(v) => toggle(src, v)}
            opts={opts}
          />
        ),
        display: g.display,
      })
    }
  }
  return out
}

/** The groups one under another (the desktop column and the phone sheet); neighbouring switches share a block. */
function Panel({
  s,
  set,
  data,
  keep,
}: {
  s: Sel
  set: (s: Sel) => void
  data: FiltersData
  keep?: Sel
}) {
  const entries = useEntries(s, set, data, keep)
  const out: React.ReactNode[] = []
  let switches: React.ReactNode[] = []
  const flush = () => {
    if (switches.length) {
      out.push(
        <div className="border-b py-2 last:border-b-0" key={'sw-' + out.length}>
          {switches}
        </div>,
      )
    }
    switches = []
  }
  for (const e of entries) {
    if (e.kind === 'switch' && e.display === 'toggle') {
      switches.push(
        <SwitchRow checked={e.on} count={e.count} key={e.key} label={e.label} onChange={e.flip} />,
      )
      continue
    }
    flush()
    out.push(
      e.kind === 'switch' ? (
        <Group count={e.on ? 1 : 0} key={e.key} title={e.label}>
          <CheckRow checked={e.on} count={e.count} label={e.label} onChange={e.flip} />
        </Group>
      ) : (
        <React.Fragment key={e.key}>{e.node}</React.Fragment>
      ),
    )
  }
  flush()
  return <>{out}</>
}

/** One row of one-tap filters above the grid: the popular values of the groups marked «у швидких чіпах». */
export function QuickChips({ className }: { className?: string }) {
  const ctx = useFilters()
  const s = ctx?.live ?? EMPTY
  const c = useCounts(ctx?.data ?? NO_DATA, s)
  if (!ctx) return null
  const { data, go } = ctx
  const config = data.config ?? DEFAULT_FILTERS
  type Q = { key: string; label: string; on: boolean; next: Sel }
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
          next: g.source === 'stock' ? { ...s, inStock: !on } : { ...s, sale: !on },
        })
    } else if (g.source === 'rating') {
      if (c.anyRated)
        chips.push({
          key: 'r',
          label: '4★ і вище',
          on: s.rating === 4,
          next: { ...s, rating: s.rating === 4 ? undefined : 4 },
        })
    } else if (isList(g.source)) {
      const src = g.source
      const options = OPTIONS[src](data) ?? []
      // The chosen ones and the three most common that still narrow the list
      const top = options
        .map((o) => ({ ...o, n: c[src].get(o.value) ?? 0, on: s[src].includes(o.value) }))
        .filter((o) => o.on || (o.n > 0 && o.n < c.total))
        .sort((a, b) => Number(b.on) - Number(a.on) || b.n - a.n)
        .slice(0, Math.max(3, s[src].length))
      for (const o of top) {
        chips.push({
          key: src + '-' + o.value,
          label: o.label,
          on: o.on,
          next: { ...s, [src]: o.on ? s[src].filter((x) => x !== o.value) : [...s[src], o.value] },
        })
      }
    }
  }
  if (!chips.length) return null
  return (
    <ul
      aria-label="Швидкі фільтри"
      className={cn('-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1 scrollbar-none', className)}
    >
      {chips.map((q) => (
        <li className="shrink-0" key={q.key}>
          <button
            aria-pressed={q.on}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap transition-colors',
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
  const chips = chipsOf(live, data)
  return (
    <aside
      aria-label="Фільтри"
      // The floating gift button (bottom-left) steps aside instead of covering the filters (utilities/useFloatingLift)
      data-floating-avoid=""
      className="hidden transition-[top] duration-300 motion-reduce:transition-none lg:sticky lg:block"
      ref={box}
      style={{ top }}
    >
      <div className="flex min-h-8 items-center gap-2 pb-2 text-sm font-semibold tracking-[0.06em] text-heading uppercase">
        <SlidersHorizontal aria-hidden className="size-4" />
        Фільтри
      </div>
      {chips.length > 0 && (
        <div className="border-b pt-1 pb-4">
          <p className="mb-2 text-xs text-muted-foreground">Ви обрали</p>
          <ChipList chips={chips} onPick={go} onReset={() => go({ ...EMPTY })} />
        </div>
      )}
      <Panel data={data} s={live} set={go} />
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
          'inline-flex h-9 items-center gap-2 rounded-(--btn-radius) border bg-card px-3.5 text-sm font-medium text-heading hover:border-primary hover:text-primary lg:hidden',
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
      <SheetContent className="h-[88dvh] gap-0 rounded-t-2xl p-0" side="bottom">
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

/** The applied filters above the grid (phones and tablets; the desktop shows them in the sidebar or the bar). */
export function ActiveChips() {
  const ctx = useFilters()
  if (!ctx) return null
  const chips = chipsOf(ctx.applied, ctx.data)
  if (!chips.length) return null
  return (
    <ChipList
      chips={chips}
      className="mb-4 lg:hidden"
      onPick={ctx.go}
      onReset={() => ctx.go({ ...EMPTY })}
    />
  )
}

/** How the desktop shows the filters: the left column (default) or a bar of dropdowns above the grid. */
export const useFilterLayout = () => useFilters()?.data.config?.layout ?? 'sidebar'

/** Desktop, layout «рядок зверху»: one button per group opening its body in a dropdown, then the switches as pills
 * that flip at once; every change applies at once (like the column), the chosen count on each button. The pills
 * are the groups the page offers with nothing chosen, so they never come and go while filtering (a group that
 * has nothing left under the current choice stays, greyed); a dropdown closes on a click outside, Esc or a scroll. */
export function FilterBar() {
  const ctx = useFilters()
  const [open, setOpen] = useState<{ key: string; right: boolean } | null>(null)
  const bar = useRef<HTMLDivElement>(null)
  const data = ctx?.data ?? { products: [], brands: [] }
  const go = ctx?.go ?? (() => {})
  const live = useEntries(ctx?.live ?? EMPTY, go, data)
  const base = useEntries(EMPTY, go, data)
  // Closes on a click outside the bar, Esc (focus back on the button) or once the page scrolls (it would ride over
  // the sticky header)
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!bar.current?.contains(e.target as Node)) setOpen(null)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      bar.current?.querySelector<HTMLButtonElement>(`[data-key="${open.key}"]`)?.focus()
      setOpen(null)
    }
    const y = window.scrollY
    const scroll = () => {
      if (Math.abs(window.scrollY - y) > 40) setOpen(null)
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc)
    window.addEventListener('scroll', scroll, { passive: true })
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', esc)
      window.removeEventListener('scroll', scroll)
    }
  }, [open])
  if (!ctx) return null
  // The stable list (with nothing chosen) plus anything chosen that it lacks; groups first, switches last
  const keys = [
    ...base.map((e) => e.key),
    ...live.filter((e) => !base.some((b) => b.key === e.key)).map((e) => e.key),
  ]
  const items = keys
    .map((key) => ({
      key,
      now: live.find((e) => e.key === key),
      was: base.find((e) => e.key === key)!,
    }))
    .map((x) => ({ ...x, e: x.now ?? x.was }))
    .sort((a, b) => Number(a.e.kind === 'switch') - Number(b.e.kind === 'switch'))
  if (!items.length) return null
  const pill = (on: boolean) =>
    cn(
      'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap transition-colors disabled:cursor-default disabled:opacity-45',
      on
        ? 'border-heading bg-heading text-background'
        : 'bg-card text-heading enabled:hover:border-heading',
    )
  // Each look gets a panel that fits it: the price slider and tiles wider, short lists as wide as they need
  const width = (d: string) =>
    d === 'slider' ? 'w-85' : d === 'tiles' ? 'w-100' : 'w-max min-w-56 max-w-105'
  return (
    <div
      aria-label="Фільтри"
      className="hidden min-w-0 flex-wrap items-center gap-2 lg:flex"
      ref={bar}
      role="group"
    >
      {items.map(({ key, now, e }) =>
        e.kind === 'switch' ? (
          <button
            aria-pressed={!!now && now.kind === 'switch' && now.on}
            className={pill(!!now && now.kind === 'switch' && now.on)}
            disabled={!now}
            key={key}
            onClick={now?.kind === 'switch' ? now.flip : undefined}
            type="button"
          >
            {e.label}
            {now?.kind === 'switch' && now.on && <X aria-hidden className="size-3.5" />}
          </button>
        ) : (
          <div className="relative" key={key}>
            <button
              aria-expanded={open?.key === key}
              className={cn(
                pill(false),
                now?.kind === 'group' && (now.chosen > 0 || open?.key === key) && 'border-heading',
              )}
              data-key={key}
              disabled={!now}
              onClick={(ev) => {
                const box = ev.currentTarget.getBoundingClientRect()
                setOpen(
                  open?.key === key
                    ? null
                    : { key, right: box.left + 400 > window.innerWidth - 16 },
                )
              }}
              title={now ? undefined : 'Немає варіантів при поточному виборі'}
              type="button"
            >
              {e.label}
              {now?.kind === 'group' && now.chosen > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-heading px-1 text-[11px] font-semibold text-background">
                  {now.chosen}
                </span>
              )}
              <ChevronDown
                aria-hidden
                className={cn(
                  'size-4 text-muted-foreground transition-transform',
                  open?.key === key && 'rotate-180',
                )}
              />
            </button>
            {open?.key === key && now?.kind === 'group' && (
              <div
                aria-label={e.label}
                className={cn(
                  'absolute top-full z-30 mt-2 max-h-[min(70vh,520px)] overflow-y-auto overscroll-contain rounded-[calc(var(--radius)*1.4)] border bg-card p-4 shadow-[0_18px_40px_-20px_rgb(0_0_0/0.35)]',
                  width(now.display),
                  open.right ? 'right-0' : 'left-0',
                )}
                role="dialog"
              >
                <BareGroups.Provider value>{now.node}</BareGroups.Provider>
              </div>
            )}
          </div>
        ),
      )}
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
