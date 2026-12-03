// Product filters of the catalogue (/shop, /catalog/<slug>, /brands/<slug>) and the search page, like good UA
// and Shopify stores (Rozetka, Makeup, Dawn/Prestige):
// - FiltersProvider: the selection lives in the URL (shareable, «Назад» works; lib/productFilters format plus the
//   search page's ?category=), changes go there with router.push({ scroll: false }) and back to page 1; a
//   pending flag dims the grid meanwhile. Counts are computed in the browser over the page's products (a compact
//   list from the server), each group against all the other chosen filters (so the groups are linked): an option
//   shows how many products it would leave; options that would leave nothing, or change nothing (every product
//   shown already has it, e.g. «В наявності» when all are in stock), hide, and a group with nothing left hides.
// - FilterSidebar (desktop, left column): every change applies at once; «Ви обрали» chips with × and «Скинути
//   все» on top, so the grid never moves; groups fold, long lists show 6 + «Показати ще».
// - FilterButton (phones and tablets): «Фільтри (N)» opens a bottom sheet with the same groups on a draft, a
//   sticky footer «Скинути» + «Показати N товарів».
// - ActiveChips: the applied filters above the grid on phones (on desktop they are in the sidebar).
// - QuickChips: the popular values of the groups marked «у швидких чіпах» (price ranges, «Зі знижкою», top
//   «Для чого»…) as one row above the grid, a one-tap filter on every screen.
// Which groups show, in what order and how (checkboxes, chips, tiles, switches, stars, the price slider with a
// histogram) comes from the manager's setup (lib/filterConfig; drawn by ./FilterGroups). Uses next/navigation,
// components/ui/sheet, lib/productFilters.
'use client'

import { SlidersHorizontal, X } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import React, { createContext, useContext, useEffect, useMemo, useRef, useState, useTransition } from 'react'

import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { pluralUk } from '@/lib/plural'
import {
  activeFilterCount,
  FEATURE_OPTIONS,
  FORM_OPTIONS,
  PURPOSE_OPTIONS,
  readFilters,
  type FilterSelection,
  type Option,
} from '@/lib/productFilters'
import { cn } from '@/utilities/cn'

import { DEFAULT_FILTERS, type FilterConfig } from '@/lib/filterConfig'
import type { VariantOpt } from '@/lib/variantFacets.server'

import { CheckRow, Group, ListGroupView, PriceGroup, shownOptions, StarsGroup, SwitchRow, type ListGroup } from './FilterGroups'
import { pricePresets } from './PriceRange'

/** One product as the filters see it (price in UAH). */
export type FacetProduct = {
  form: string | null
  purpose: string[]
  features: string[]
  brands: string[]
  /** Non-brand category slugs (used by the search page's «Категорія»). */
  cats: string[]
  price: number | null
  available: boolean
  sale: boolean
  rating: number
  /** Variant option values «type:value» this product has in stock. */
  opts: string[]
}

export type FiltersData = {
  products: FacetProduct[]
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
const EMPTY: Sel = { form: [], purpose: [], features: [], brand: [], category: [], opt: [], inStock: false, sale: false }
const KEYS = ['form', 'purpose', 'features', 'brand', 'category', 'opt', 'min', 'max', 'stock', 'sale', 'rating', 'page']
const NOUN: [string, string, string] = ['товар', 'товари', 'товарів']

type Skip = ListGroup | 'price' | 'stock' | 'sale' | 'rating' | `opt:${string}`
const typeOf = (o: string) => o.slice(0, o.indexOf(':'))
function matches(p: FacetProduct, s: Sel, skip?: Skip) {
  if (skip !== 'form' && s.form.length && !(p.form && s.form.includes(p.form))) return false
  if (skip !== 'purpose' && s.purpose.length && !s.purpose.some((v) => p.purpose.includes(v))) return false
  if (skip !== 'features' && s.features.length && !s.features.some((v) => p.features.includes(v))) return false
  if (skip !== 'brand' && s.brand.length && !s.brand.some((v) => p.brands.includes(v))) return false
  if (skip !== 'category' && s.category.length && !s.category.some((v) => p.cats.includes(v))) return false
  if (skip !== 'price' && s.min != null && (p.price ?? 0) < s.min) return false
  if (skip !== 'price' && s.max != null && (p.price ?? 0) > s.max) return false
  if (skip !== 'stock' && s.inStock && !p.available) return false
  if (skip !== 'sale' && s.sale && !p.sale) return false
  if (skip !== 'rating' && s.rating && p.rating < s.rating) return false
  // Variants: within a type any chosen value, every chosen type
  if (s.opt.length) {
    for (const t of new Set(s.opt.map(typeOf))) {
      if (skip === `opt:${t}`) continue
      if (!s.opt.some((o) => typeOf(o) === t && p.opts.includes(o))) return false
    }
  }
  return true
}

function selectionFrom(params: URLSearchParams, withCategory: boolean): Sel {
  const obj: Record<string, string | string[]> = {}
  for (const key of new Set(params.keys())) {
    const all = params.getAll(key)
    obj[key] = all.length > 1 ? all : all[0]
  }
  return { ...readFilters(obj), category: withCategory ? params.getAll('category') : [] }
}

function toQuery(base: URLSearchParams, s: Sel) {
  const next = new URLSearchParams(base.toString())
  for (const k of KEYS) next.delete(k)
  for (const g of ['brand', 'category', 'form', 'purpose', 'features', 'opt'] as const) for (const v of s[g]) next.append(g, v)
  if (s.min != null) next.set('min', String(s.min))
  if (s.max != null) next.set('max', String(s.max))
  if (s.inStock) next.set('stock', '1')
  if (s.sale) next.set('sale', '1')
  if (s.rating) next.set('rating', String(s.rating))
  return next.toString()
}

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

export function FiltersProvider({ data, children }: { data: FiltersData; children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const key = searchParams.toString()
  const withCategory = !!data.categories
  const applied = useMemo(() => selectionFrom(new URLSearchParams(key), withCategory), [key, withCategory])
  const [live, setLive] = useState(applied)
  useEffect(() => setLive(applied), [applied])
  const [pending, startTransition] = useTransition()

  const go = (s: Sel) => {
    setLive(s)
    const qs = toQuery(new URLSearchParams(key), s)
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false }))
  }

  return <FiltersContext.Provider value={{ data, applied, live, go, pending }}>{children}</FiltersContext.Provider>
}

// ── Counts and chips ────────────────────────────────────────────────────────────────────────────────
function useCounts(products: FacetProduct[], s: Sel) {
  return useMemo(() => {
    const tally = (skip: ListGroup, pick: (p: FacetProduct) => string[]) => {
      const m = new Map<string, number>()
      for (const p of products) if (matches(p, s, skip)) for (const v of pick(p)) m.set(v, (m.get(v) ?? 0) + 1)
      return m
    }
    // Every option that exists in this catalogue at all (no choice applied): the rest never show
    const baseTally = (pick: (p: FacetProduct) => string[]) => {
      const m = new Map<string, number>()
      for (const p of products) for (const v of pick(p)) m.set(v, (m.get(v) ?? 0) + 1)
      return m
    }
    const priced = products.filter((p) => matches(p, s, 'price') && p.price != null).map((p) => p.price!)
    const all = priced.length ? priced : products.map((p) => p.price).filter((v): v is number => v != null)
    return {
      brand: tally('brand', (p) => p.brands),
      category: tally('category', (p) => p.cats),
      form: tally('form', (p) => (p.form ? [p.form] : [])),
      purpose: tally('purpose', (p) => p.purpose),
      features: tally('features', (p) => p.features),
      stock: products.filter((p) => matches(p, s, 'stock') && p.available).length,
      sale: products.filter((p) => matches(p, s, 'sale') && p.sale).length,
      rating4: products.filter((p) => matches(p, s, 'rating') && p.rating >= 4).length,
      rating3: products.filter((p) => matches(p, s, 'rating') && p.rating >= 3).length,
      base: {
        brand: baseTally((p) => p.brands),
        category: baseTally((p) => p.cats),
        form: baseTally((p) => (p.form ? [p.form] : [])),
        purpose: baseTally((p) => p.purpose),
        features: baseTally((p) => p.features),
      },
      prices: priced,
      // Per variant type: how many products each value would leave (against every other choice)
      variant: (type: string) => {
        const m = new Map<string, number>()
        for (const p of products) if (matches(p, s, `opt:${type}`)) for (const o of p.opts) if (typeOf(o) === type) m.set(o.slice(type.length + 1), (m.get(o.slice(type.length + 1)) ?? 0) + 1)
        return m
      },
      variantBase: (type: string) => {
        const m = new Map<string, number>()
        for (const p of products) for (const o of p.opts) if (typeOf(o) === type) m.set(o.slice(type.length + 1), (m.get(o.slice(type.length + 1)) ?? 0) + 1)
        return m
      },
      allPrices: products.map((p) => p.price).filter((v): v is number => v != null),
      anyRated: products.some((p) => p.rating > 0),
      floor: all.length ? Math.floor(Math.min(...all)) : 0,
      ceil: all.length ? Math.ceil(Math.max(...all)) : 0,
      total: products.filter((p) => matches(p, s)).length,
    }
  }, [products, s])
}

type Chip = { key: string; label: string; next: Sel }
function chipsOf(s: Sel, data: FiltersData): Chip[] {
  const name = (options: Option[] | undefined, v: string) => options?.find((o) => o.value === v)?.label ?? v
  const drop = (g: ListGroup, v: string): Sel => ({ ...s, [g]: s[g].filter((x) => x !== v) })
  return [
    ...(s.min != null || s.max != null
      ? [{ key: 'price', label: s.min != null && s.max != null ? `${s.min}–${s.max} ₴` : s.min != null ? `від ${s.min} ₴` : `до ${s.max} ₴`, next: { ...s, min: undefined, max: undefined } }]
      : []),
    ...(s.inStock ? [{ key: 'stock', label: 'В наявності', next: { ...s, inStock: false } }] : []),
    ...(s.sale ? [{ key: 'sale', label: 'Зі знижкою', next: { ...s, sale: false } }] : []),
    ...(s.rating ? [{ key: 'rating', label: `Від ${s.rating}★`, next: { ...s, rating: undefined } }] : []),
    ...s.brand.map((v) => ({ key: `b-${v}`, label: name(data.brands, v), next: drop('brand', v) })),
    ...s.category.map((v) => ({ key: `c-${v}`, label: name(data.categories, v), next: drop('category', v) })),
    ...s.form.map((v) => ({ key: `f-${v}`, label: name(FORM_OPTIONS, v), next: drop('form', v) })),
    ...s.purpose.map((v) => ({ key: `p-${v}`, label: name(PURPOSE_OPTIONS, v), next: drop('purpose', v) })),
    ...s.features.map((v) => ({ key: `x-${v}`, label: name(FEATURE_OPTIONS, v), next: drop('features', v) })),
    ...s.opt.map((v) => ({ key: `o-${v}`, label: data.variantOptions?.find((o) => `${o.type}:${o.value}` === v)?.label ?? v.split(':')[1], next: { ...s, opt: s.opt.filter((x) => x !== v) } })),
  ]
}

function ChipList({ chips, onPick, onReset, className }: { chips: Chip[]; onPick: (s: Sel) => void; onReset: () => void; className?: string }) {
  return (
    <ul className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {chips.map((c) => (
        <li key={c.key}>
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
      <li>
        <button className="h-8 px-1.5 text-[13px] font-medium text-primary underline-offset-4 hover:underline" onClick={onReset} type="button">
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

function Panel({ s, set, data }: { s: Sel; set: (s: Sel) => void; data: FiltersData }) {
  const c = useCounts(data.products, s)
  const config = data.config ?? DEFAULT_FILTERS
  const toggle = (g: ListGroup, v: string) => set({ ...s, [g]: s[g].includes(v) ? s[g].filter((x) => x !== v) : [...s[g], v] })
  // A yes / no filter is worth showing when chosen or when it narrows the list
  const useful = (count: number, chosen: boolean) => chosen || (count > 0 && count < c.total)

  // Neighbouring switches share one block without a heading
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
  for (const g of config.groups) {
    if (g.source === 'stock' || g.source === 'sale') {
      const on = g.source === 'stock' ? s.inStock : s.sale
      const n = g.source === 'stock' ? c.stock : c.sale
      if (!useful(n, on)) continue
      const flip = () => set(g.source === 'stock' ? { ...s, inStock: !s.inStock } : { ...s, sale: !s.sale })
      if (g.display === 'toggle') {
        switches.push(<SwitchRow checked={on} count={n} key={g.source} label={g.label} onChange={flip} />)
        continue
      }
      flush()
      out.push(
        <Group count={on ? 1 : 0} key={g.source} title={g.label}>
          <CheckRow checked={on} count={n} label={g.label} onChange={flip} />
        </Group>,
      )
      continue
    }
    flush()
    if (g.source === 'price') {
      out.push(<PriceGroup cfg={g} ceil={c.ceil} floor={c.floor} key="price" prices={c.prices} s={s} set={set} />)
    } else if (g.source === 'rating') {
      if (c.anyRated) out.push(<StarsGroup cfg={g} counts={{ r4: c.rating4, r3: c.rating3 }} key="rating" s={s} set={set} />)
    } else if (g.source === 'variant' && g.variantType) {
      const type = g.variantType
      const options = (data.variantOptions ?? []).filter((o) => o.type === type).map((o) => ({ value: o.value, label: o.label, swatch: o.swatch }))
      const chosen = s.opt.filter((o) => typeOf(o) === type).map((o) => o.slice(type.length + 1))
      const opts = shownOptions(options, c.variant(type), c.variantBase(type), chosen, c.total, config.zero)
      const flip = (v: string) => {
        const key = `${type}:${v}`
        set({ ...s, opt: s.opt.includes(key) ? s.opt.filter((x) => x !== key) : [...s.opt, key] })
      }
      out.push(<ListGroupView cfg={g} chosenCount={chosen.length} key={`variant:${type}`} onToggle={flip} opts={opts} />)
    } else if (isList(g.source)) {
      const src = g.source
      const options = OPTIONS[src](data)
      if (!options) continue
      const opts = shownOptions(options, c[src], c.base[src], s[src], c.total, config.zero)
      out.push(<ListGroupView cfg={g} chosenCount={s[src].length} key={src} onToggle={(v) => toggle(src, v)} opts={opts} />)
    }
  }
  flush()
  return <>{out}</>
}

/** One row of one-tap filters above the grid: the popular values of the groups marked «у швидких чіпах». */
export function QuickChips({ className }: { className?: string }) {
  const ctx = useFilters()
  const s = ctx?.live ?? EMPTY
  const c = useCounts(ctx?.data.products ?? [], s)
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
        chips.push({ key: 'p-' + p.label, label: p.label, on, next: on ? { ...s, min: undefined, max: undefined } : { ...s, min: p.min, max: p.max } })
      }
    } else if (g.source === 'stock' || g.source === 'sale') {
      const on = g.source === 'stock' ? s.inStock : s.sale
      const n = g.source === 'stock' ? c.stock : c.sale
      if (on || (n > 0 && n < c.total)) chips.push({ key: g.source, label: g.label, on, next: g.source === 'stock' ? { ...s, inStock: !on } : { ...s, sale: !on } })
    } else if (g.source === 'rating') {
      if (c.anyRated) chips.push({ key: 'r', label: '4★ і вище', on: s.rating === 4, next: { ...s, rating: s.rating === 4 ? undefined : 4 } })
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
        chips.push({ key: src + '-' + o.value, label: o.label, on: o.on, next: { ...s, [src]: o.on ? s[src].filter((x) => x !== o.value) : [...s[src], o.value] } })
      }
    }
  }
  if (!chips.length) return null
  return (
    <ul aria-label="Швидкі фільтри" className={cn('-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]', className)}>
      {chips.map((q) => (
        <li className="shrink-0" key={q.key}>
          <button
            aria-pressed={q.on}
            className={cn(
              'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap transition-colors',
              q.on ? 'border-heading bg-heading text-background' : 'bg-card text-heading hover:border-heading',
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
      const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sticky-top')) || 24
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
  const c = useCounts(ctx?.data.products ?? [], draft)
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
          'inline-flex h-9 items-center gap-2 rounded-[var(--radius)] border bg-card px-3.5 text-sm font-medium text-heading hover:border-primary hover:text-primary lg:hidden',
          n > 0 && 'border-primary',
        )}
        onClick={() => onOpenChange(true)}
        type="button"
      >
        <SlidersHorizontal aria-hidden className="size-4" />
        Фільтри
        <span className={cn('grid h-5 min-w-5 place-items-center rounded-full px-1 text-[11px] font-semibold', n > 0 ? 'bg-primary text-primary-foreground' : 'invisible')}>
          {n || 0}
        </span>
      </button>
      <SheetContent className="max-h-[88dvh] gap-0 rounded-t-2xl p-0" side="bottom">
        <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-border" aria-hidden />
        <div className="flex items-center gap-2 border-b px-5 pt-2 pb-3 pr-12">
          <SheetTitle className="text-base font-semibold text-heading">Фільтри</SheetTitle>
          <SheetDescription className="sr-only">Оберіть властивості товарів, щоб звузити список.</SheetDescription>
        </div>
        {chipsOf(draft, data).length > 0 && (
          <div className="border-b px-5 py-3">
            <ChipList chips={chipsOf(draft, data)} onPick={setDraft} onReset={() => setDraft({ ...EMPTY })} />
          </div>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5">
          <Panel data={data} s={draft} set={setDraft} />
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-3 border-t bg-background px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            className="h-11 rounded-[var(--radius)] border px-4 text-sm font-medium text-heading hover:border-heading hover:bg-muted disabled:opacity-50"
            disabled={activeFilterCount(draft) === 0}
            onClick={() => setDraft({ ...EMPTY })}
            type="button"
          >
            Скинути
          </button>
          <button
            className="h-11 rounded-[var(--radius)] bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover disabled:opacity-60"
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

/** The applied filters above the grid (phones and tablets; the desktop shows them in the sidebar). */
export function ActiveChips() {
  const ctx = useFilters()
  if (!ctx) return null
  const chips = chipsOf(ctx.applied, ctx.data)
  if (!chips.length) return null
  return <ChipList chips={chips} className="mb-4 lg:hidden" onPick={ctx.go} onReset={() => ctx.go({ ...EMPTY })} />
}

/** «N товарів» that follows the sidebar at once (the server count lags until the page loads). */
export function useLiveTotal(fallback: number) {
  const ctx = useFilters()
  const live = ctx?.live
  const products = ctx?.data.products
  return useMemo(() => (live && products ? products.filter((p) => matches(p, live)).length : fallback), [live, products, fallback])
}
