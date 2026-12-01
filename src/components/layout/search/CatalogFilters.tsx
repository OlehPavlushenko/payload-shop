// Catalog filters of the shop / category page (the theme's facets drawer): a «Фільтри» button with the active
// count for the toolbar, a left drawer (phones and desktop) with collapsible groups — Ціна (from–to), Наявність,
// Бренд, Форма випуску, Для чого, Особливості — each option with its count (options with 0 in this category
// hide), «Очистити все» and «Показати N товарів»; and the active filters as removable chips above the grid.
// The draft selection lives here until applied; applying writes it to the URL (?form=…&purpose=…&brand=…
// &min=&max=&stock=1), keeping the category, search and sort and going back to the first page. Counts are
// computed in the browser over the category's products (a compact list from the server).
// Uses lib/productFilters (options, readFilters, facetCounts, activeFilterCount), components/ui/sheet and
// next/navigation.
'use client'

import { ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import React, { useMemo, useState, useTransition } from 'react'

import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { pluralUk } from '@/lib/plural'
import {
  activeFilterCount,
  FEATURE_OPTIONS,
  FORM_OPTIONS,
  facetCounts,
  PURPOSE_OPTIONS,
  readFilters,
  type FilterSelection,
  type Option,
} from '@/lib/productFilters'
import { cn } from '@/utilities/cn'

/** One product as the filters see it (prices in UAH). */
export type FacetProduct = {
  form: string | null
  purpose: string[]
  features: string[]
  brands: string[]
  price: number | null
  available: boolean
}

type Group = 'form' | 'purpose' | 'features' | 'brand'
type Props = {
  products: FacetProduct[]
  brands: Option[]
  /** Hide the brand group (a brand's own page). */
  hideBrand?: boolean
}

const PARAM_KEYS = ['form', 'purpose', 'features', 'brand', 'min', 'max', 'stock', 'page']

function matches(p: FacetProduct, s: FilterSelection, skip?: Group) {
  if (skip !== 'form' && s.form.length && !(p.form && s.form.includes(p.form))) return false
  if (skip !== 'purpose' && s.purpose.length && !s.purpose.some((v) => p.purpose.includes(v))) return false
  if (skip !== 'features' && s.features.length && !s.features.some((v) => p.features.includes(v))) return false
  if (skip !== 'brand' && s.brand.length && !s.brand.some((v) => p.brands.includes(v))) return false
  if (s.min != null && (p.price ?? 0) < s.min) return false
  if (s.max != null && (p.price ?? 0) > s.max) return false
  if (s.inStock && !p.available) return false
  return true
}

function toParams(base: URLSearchParams, s: FilterSelection) {
  const next = new URLSearchParams(base.toString())
  for (const k of PARAM_KEYS) next.delete(k)
  for (const v of s.form) next.append('form', v)
  for (const v of s.purpose) next.append('purpose', v)
  for (const v of s.features) next.append('features', v)
  for (const v of s.brand) next.append('brand', v)
  if (s.min != null) next.set('min', String(s.min))
  if (s.max != null) next.set('max', String(s.max))
  if (s.inStock) next.set('stock', '1')
  return next
}

function selectionFrom(params: URLSearchParams): FilterSelection {
  const obj: Record<string, string | string[]> = {}
  for (const key of new Set(params.keys())) {
    const all = params.getAll(key)
    obj[key] = all.length > 1 ? all : all[0]
  }
  return readFilters(obj)
}

const EMPTY: FilterSelection = { form: [], purpose: [], features: [], brand: [], inStock: false }

export function CatalogFilters({ products, brands, hideBrand }: Props) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const applied = useMemo(() => selectionFrom(new URLSearchParams(searchParams.toString())), [searchParams])
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<FilterSelection>(applied)
  const [pending, startTransition] = useTransition()

  const go = (s: FilterSelection) => {
    const qs = toParams(new URLSearchParams(searchParams.toString()), s).toString()
    startTransition(() => router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false }))
  }

  const onOpenChange = (v: boolean) => {
    if (v) setDraft(applied)
    setOpen(v)
  }

  const counts = useMemo(() => {
    const byGroup = (g: Group) => products.filter((p) => matches(p, draft, g))
    const brandCount = new Map<string, number>()
    for (const p of byGroup('brand')) for (const b of p.brands) brandCount.set(b, (brandCount.get(b) ?? 0) + 1)
    return {
      form: facetCounts(byGroup('form')).form,
      purpose: facetCounts(byGroup('purpose')).purpose,
      features: facetCounts(byGroup('features')).features,
      brand: brandCount,
      inStock: products.filter((p) => matches(p, { ...draft, inStock: false }) && p.available).length,
      total: products.filter((p) => matches(p, draft)).length,
    }
  }, [products, draft])

  const prices = products.map((p) => p.price).filter((v): v is number => v != null)
  const priceFloor = prices.length ? Math.floor(Math.min(...prices)) : 0
  const priceCeil = prices.length ? Math.ceil(Math.max(...prices)) : 0

  const toggle = (g: Group, v: string) =>
    setDraft((d) => ({ ...d, [g]: d[g].includes(v) ? d[g].filter((x) => x !== v) : [...d[g], v] }))

  const activeCount = activeFilterCount(applied)
  const label = (options: Option[], v: string) => options.find((o) => o.value === v)?.label ?? v

  // Applied filters as chips (each removes itself).
  const chips: { key: string; label: string; remove: FilterSelection }[] = [
    ...applied.brand.map((v) => ({ key: `b-${v}`, label: label(brands, v), remove: { ...applied, brand: applied.brand.filter((x) => x !== v) } })),
    ...applied.form.map((v) => ({ key: `f-${v}`, label: label(FORM_OPTIONS, v), remove: { ...applied, form: applied.form.filter((x) => x !== v) } })),
    ...applied.purpose.map((v) => ({ key: `p-${v}`, label: label(PURPOSE_OPTIONS, v), remove: { ...applied, purpose: applied.purpose.filter((x) => x !== v) } })),
    ...applied.features.map((v) => ({ key: `x-${v}`, label: label(FEATURE_OPTIONS, v), remove: { ...applied, features: applied.features.filter((x) => x !== v) } })),
    ...(applied.min != null || applied.max != null
      ? [{
          key: 'price',
          label: `${applied.min ?? priceFloor} – ${applied.max ?? priceCeil} ₴`,
          remove: { ...applied, min: undefined, max: undefined },
        }]
      : []),
    ...(applied.inStock ? [{ key: 'stock', label: 'В наявності', remove: { ...applied, inStock: false } }] : []),
  ]

  const group = (g: Group, title: string, options: Option[]) => {
    const visible = options.filter((o) => (counts[g].get(o.value) ?? 0) > 0 || draft[g].includes(o.value))
    if (!visible.length) return null
    return (
      <FacetGroup count={draft[g].length} title={title}>
        <ul className="grid gap-0.5">
          {visible.map((o) => (
            <li key={o.value}>
              <CheckRow
                checked={draft[g].includes(o.value)}
                count={counts[g].get(o.value) ?? 0}
                label={o.label}
                onChange={() => toggle(g, o.value)}
              />
            </li>
          ))}
        </ul>
      </FacetGroup>
    )
  }

  const numberInput = (key: 'min' | 'max', placeholder: number, aria: string) => (
    <label className="relative block">
      <span className="sr-only">{aria}</span>
      <input
        className="h-11 w-full rounded-[var(--radius)] border border-input bg-background pr-8 pl-3 text-sm text-heading tabular-nums focus:border-primary focus:outline-none"
        inputMode="numeric"
        min={0}
        onChange={(e) => {
          const n = e.target.value === '' ? undefined : Math.max(0, Math.round(Number(e.target.value)))
          setDraft((d) => ({ ...d, [key]: Number.isFinite(n) ? n : undefined }))
        }}
        placeholder={String(placeholder)}
        type="number"
        value={draft[key] ?? ''}
      />
      <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
        ₴
      </span>
    </label>
  )

  return (
    <>
      <Sheet onOpenChange={onOpenChange} open={open}>
        <Button
          className="bg-transparent"
          onClick={() => onOpenChange(true)}
          size="sm"
          variant="outline"
        >
          <SlidersHorizontal aria-hidden />
          Фільтри
          {activeCount > 0 && (
            <span className="ml-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-primary px-1 text-[11px] font-semibold text-primary-foreground">
              {activeCount}
            </span>
          )}
        </Button>
        <SheetContent className="flex w-[min(400px,100vw)] flex-col gap-0 p-0 sm:max-w-[400px]" side="left">
          <div className="flex items-center gap-3 border-b px-5 py-4 pr-12">
            <SheetTitle className="inline-flex items-center gap-2 text-sm font-semibold tracking-[0.06em] text-heading uppercase">
              <SlidersHorizontal aria-hidden className="size-[18px]" />
              Фільтри
            </SheetTitle>
            <SheetDescription className="sr-only">Оберіть властивості товарів, щоб звузити список.</SheetDescription>
            {activeFilterCount(draft) > 0 && (
              <button
                className="ml-auto text-sm font-medium text-primary hover:underline"
                onClick={() => setDraft({ ...EMPTY })}
                type="button"
              >
                Очистити все
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-5">
            {priceCeil > 0 && (
              <FacetGroup count={draft.min != null || draft.max != null ? 1 : 0} title="Ціна">
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  {numberInput('min', priceFloor, 'Ціна від')}
                  <span aria-hidden className="text-muted-foreground">
                    –
                  </span>
                  {numberInput('max', priceCeil, 'Ціна до')}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Від {priceFloor} до {priceCeil} ₴
                </p>
              </FacetGroup>
            )}
            <FacetGroup count={draft.inStock ? 1 : 0} title="Наявність">
              <CheckRow
                checked={draft.inStock}
                count={counts.inStock}
                label="В наявності"
                onChange={() => setDraft((d) => ({ ...d, inStock: !d.inStock }))}
              />
            </FacetGroup>
            {!hideBrand && group('brand', 'Бренд', brands)}
            {group('form', 'Форма випуску', FORM_OPTIONS)}
            {group('purpose', 'Для чого', PURPOSE_OPTIONS)}
            {group('features', 'Особливості', FEATURE_OPTIONS)}
          </div>

          <div className="grid grid-cols-[auto_1fr] gap-3 border-t p-5">
            <Button className="bg-transparent" onClick={() => setOpen(false)} variant="outline">
              Скасувати
            </Button>
            <Button
              disabled={counts.total === 0}
              onClick={() => {
                go(draft)
                setOpen(false)
              }}
            >
              {counts.total === 0
                ? 'Немає товарів'
                : `Показати ${counts.total} ${pluralUk(counts.total, ['товар', 'товари', 'товарів'])}`}
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {chips.length > 0 && (
        <ActiveChipsPortal>
          <ul aria-busy={pending} className="flex flex-wrap items-center gap-2 aria-busy:opacity-60">
            {chips.map((c) => (
              <li key={c.key}>
                <button
                  aria-label={`Прибрати фільтр «${c.label}»`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border bg-card pr-2.5 pl-3.5 text-sm text-heading transition-colors hover:border-heading"
                  onClick={() => go(c.remove)}
                  type="button"
                >
                  {c.label}
                  <X aria-hidden className="size-3.5" />
                </button>
              </li>
            ))}
            <li>
              <button
                className="px-2 text-sm font-medium text-primary underline-offset-4 hover:underline"
                onClick={() => go({ ...EMPTY })}
                type="button"
              >
                Очистити все
              </button>
            </li>
          </ul>
        </ActiveChipsPortal>
      )}
    </>
  )
}

/** The chips render in the toolbar's second row (CatalogResults puts children after the tools). */
function ActiveChipsPortal({ children }: { children: React.ReactNode }) {
  return <div className="order-last w-full">{children}</div>
}

function FacetGroup({ title, count, children }: { title: string; count: number; children: React.ReactNode }) {
  return (
    <details className="group border-b last:border-b-0" open>
      <summary className="flex cursor-pointer list-none items-center gap-2 py-4 text-sm font-semibold text-heading [&::-webkit-details-marker]:hidden">
        {title}
        {count > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-secondary px-1 text-[11px] text-heading">
            {count}
          </span>
        )}
        <ChevronDown aria-hidden className="ml-auto size-4 transition-transform group-open:rotate-180" />
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  )
}

function CheckRow({
  checked,
  label,
  count,
  onChange,
}: {
  checked: boolean
  label: string
  count: number
  onChange: () => void
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 py-1.5 text-sm text-foreground hover:text-heading">
      <input checked={checked} className="peer sr-only" onChange={onChange} type="checkbox" />
      <span
        aria-hidden
        className={cn(
          'grid size-5 shrink-0 place-items-center rounded-[5px] border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring',
          checked ? 'border-primary bg-primary text-primary-foreground' : 'border-input bg-background',
        )}
      >
        {checked && (
          <svg className="size-3" fill="none" stroke="currentColor" strokeWidth={3} viewBox="0 0 24 24">
            <path d="M5 12l5 5L20 7" />
          </svg>
        )}
      </span>
      <span className="flex-1">{label}</span>
      <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
    </label>
  )
}
