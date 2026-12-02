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
// Groups: Ціна (./PriceRange), Наявність, Зі знижкою, Рейтинг (when rated products exist), Бренд, Категорія
// (search), Форма випуску, Для чого, Особливості. Uses next/navigation, components/ui/sheet, lib/productFilters.
'use client'

import { ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import React, { createContext, useContext, useEffect, useMemo, useState, useTransition } from 'react'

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

import { PriceRange } from './PriceRange'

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
}

type ListGroup = 'brand' | 'category' | 'form' | 'purpose' | 'features'
type Sel = FilterSelection
const EMPTY: Sel = { form: [], purpose: [], features: [], brand: [], category: [], inStock: false, sale: false }
const KEYS = ['form', 'purpose', 'features', 'brand', 'category', 'min', 'max', 'stock', 'sale', 'rating', 'page']
const NOUN: [string, string, string] = ['товар', 'товари', 'товарів']

type Skip = ListGroup | 'price' | 'stock' | 'sale' | 'rating'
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
  for (const g of ['brand', 'category', 'form', 'purpose', 'features'] as const) for (const v of s[g]) next.append(g, v)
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
function Panel({ s, set, data }: { s: Sel; set: (s: Sel) => void; data: FiltersData }) {
  const c = useCounts(data.products, s)
  const toggle = (g: ListGroup, v: string) => set({ ...s, [g]: s[g].includes(v) ? s[g].filter((x) => x !== v) : [...s[g], v] })

  // Worth showing: chosen, or narrows the list (leaves some products, but not all of those shown now)
  const useful = (count: number, chosen: boolean, groupEmpty = true) => chosen || (count > 0 && !(groupEmpty && count >= c.total))

  const list = (g: ListGroup, title: string, options: Option[] | undefined) => {
    if (!options) return null
    const visible = options.filter((o) => useful(c[g].get(o.value) ?? 0, s[g].includes(o.value), !s[g].length))
    if (!visible.length) return null
    return (
      <Group count={s[g].length} key={g} title={title}>
        <Fold items={visible.map((o) => (
          <CheckRow checked={s[g].includes(o.value)} count={c[g].get(o.value) ?? 0} key={o.value} label={o.label} onChange={() => toggle(g, o.value)} />
        ))} />
      </Group>
    )
  }

  const showStock = useful(c.stock, s.inStock)
  const showSale = useful(c.sale, s.sale)
  const showRating = c.anyRated && useful(c.rating4, s.rating === 4)

  return (
    <>
      {c.ceil > c.floor && (
        <Group count={s.min != null || s.max != null ? 1 : 0} title="Ціна">
          <PriceRange ceil={c.ceil} floor={c.floor} max={s.max} min={s.min} onCommit={(min, max) => set({ ...s, min, max })} />
        </Group>
      )}
      {(showStock || showSale || showRating) && (
        <Group count={(s.inStock ? 1 : 0) + (s.sale ? 1 : 0) + (s.rating ? 1 : 0)} title={showStock ? 'Наявність і знижки' : showSale ? 'Знижки' : 'Рейтинг'}>
          {showStock && <CheckRow checked={s.inStock} count={c.stock} label="В наявності" onChange={() => set({ ...s, inStock: !s.inStock })} />}
          {showSale && <CheckRow checked={s.sale} count={c.sale} label="Зі знижкою" onChange={() => set({ ...s, sale: !s.sale })} />}
          {showRating && (
            <CheckRow checked={s.rating === 4} count={c.rating4} label="Рейтинг 4★ і вище" onChange={() => set({ ...s, rating: s.rating ? undefined : 4 })} />
          )}
        </Group>
      )}
      {!data.hideBrand && list('brand', 'Бренд', data.brands)}
      {list('category', 'Категорія', data.categories)}
      {list('form', 'Форма випуску', FORM_OPTIONS)}
      {list('purpose', 'Для чого', PURPOSE_OPTIONS)}
      {list('features', 'Особливості', FEATURE_OPTIONS)}
    </>
  )
}

/** Desktop: the left column; every change applies at once. */
export function FilterSidebar() {
  const ctx = useFilters()
  if (!ctx) return null
  const { live, go, data } = ctx
  const chips = chipsOf(live, data)
  return (
    <aside aria-label="Фільтри" className="hidden lg:block">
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
          'inline-flex h-9 items-center gap-2 rounded-[var(--radius)] border bg-card px-3.5 text-sm font-medium text-heading lg:hidden',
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
            className="h-11 rounded-[var(--radius)] border px-4 text-sm font-medium text-heading disabled:opacity-50"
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

// ── Pieces ──────────────────────────────────────────────────────────────────────────────────────────
function Group({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <details className="group/f border-b last:border-b-0" open>
      <summary className="flex cursor-pointer list-none items-center gap-2 py-3.5 text-sm font-semibold text-heading select-none [&::-webkit-details-marker]:hidden">
        {title}
        {count > 0 && <span className="grid h-5 min-w-5 place-items-center rounded-full bg-secondary px-1 text-[11px] text-heading">{count}</span>}
        <ChevronDown aria-hidden className="ml-auto size-4 text-muted-foreground transition-transform group-open/f:rotate-180" />
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  )
}

const FOLD = 6
function Fold({ items }: { items: React.ReactNode[] }) {
  const [all, setAll] = useState(false)
  const extra = items.length - FOLD
  return (
    <>
      <ul className="grid gap-0.5">
        {(all || extra <= 1 ? items : items.slice(0, FOLD)).map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
      {extra > 1 && (
        <button className="mt-1.5 text-[13px] font-medium text-primary underline-offset-4 hover:underline" onClick={() => setAll(!all)} type="button">
          {all ? 'Згорнути' : `Показати ще ${extra}`}
        </button>
      )}
    </>
  )
}

function CheckRow({ checked, label, count, onChange }: { checked: boolean; label: string; count: number; onChange: () => void }) {
  const off = count === 0 && !checked
  return (
    <label className={cn('flex cursor-pointer items-center gap-2.5 py-1.5 text-sm text-foreground hover:text-heading', off && 'pointer-events-none opacity-45')}>
      <input checked={checked} className="peer sr-only" disabled={off} onChange={onChange} type="checkbox" />
      <span
        aria-hidden
        className={cn(
          'grid size-[18px] shrink-0 place-items-center rounded-[5px] border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring',
          checked ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-background',
        )}
      >
        {checked && (
          <svg className="size-3" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
            <path d="M5 12l5 5L20 7" />
          </svg>
        )}
      </span>
      <span className="flex-1 leading-snug">{label}</span>
      <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
    </label>
  )
}
