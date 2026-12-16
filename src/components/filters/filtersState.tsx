// Product filters' shared state: the page's data shape (FiltersData), the selection in the URL (FiltersProvider:
// router.push without scrolling, back to page 1, a pending flag), the context and its small readers.
// Uses next/navigation, lib/filters, lib/productFilters.
'use client'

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

import { selectionFrom, toQuery, type FacetCounts, type FacetProduct } from '@/lib/filters'
import { type FilterSelection, type Option } from '@/lib/productFilters'

import { type FilterConfig } from '@/lib/filterConfig'
import type { VariantOpt } from '@/lib/variantFacets.server'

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

export type Sel = FilterSelection
export const NO_DATA: FiltersData = { products: [], brands: [] }
export const NOUN: [string, string, string] = ['товар', 'товари', 'товарів']

// ── Shared state ────────────────────────────────────────────────────────────────────────────────────
export type Ctx = {
  data: FiltersData
  applied: Sel
  /** The sidebar's selection: the applied one, ahead of the URL while it loads. */
  live: Sel
  go: (s: Sel) => void
  /** Another catalogue address (the sort) through the same transition: the grid dims while it loads. */
  push: (url: string) => void
  pending: boolean
}
export const FiltersContext = createContext<Ctx | null>(null)
export const useFilters = () => useContext(FiltersContext)

/** Whether the grid is waiting for a filter change (to dim it). */
export const useFiltersPending = () => useFilters()?.pending ?? false

const headOf = () =>
  parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--sticky-top')) || 24

/** Phones and tablets (the filters are a sheet or a chip row): a change made deep in the grid goes back to the top
 * of the results, under the header — the new list starts there. Desktops keep the page still (the buyer ticks
 * several boxes in the column under the cursor); `afterLoad` only steps back when the shorter list left nothing
 * of it on the screen. */
function toResults() {
  if (window.matchMedia('(min-width: 1024px)').matches) return
  const el = document.querySelector('[data-filter-results]')
  if (!el) return
  const top = el.getBoundingClientRect().top
  if (top < 0) window.scrollTo({ top: window.scrollY + top - headOf(), behavior: 'smooth' })
}

const results = () => document.querySelector<HTMLElement>('[data-filter-results]')

/** Desktops: while the pointer is in the filter column the results keep their height, so a shorter list doesn't
 * shorten the page and slide the column (and the next box to tick) away under the cursor. */
function holdHeight() {
  if (!window.matchMedia('(min-width: 1024px)').matches) return
  const el = results()
  if (el && !el.style.minHeight) el.style.minHeight = `${el.offsetHeight}px`
}

/** The pointer left the column (or never was there): the results take their real height, and when the shorter
 * list ended above the screen the page steps back to its top. */
function release() {
  const el = results()
  if (!el || !window.matchMedia('(min-width: 1024px)').matches) return
  el.style.minHeight = ''
  const box = el.getBoundingClientRect()
  if (box.bottom < window.innerHeight * 0.25)
    window.scrollTo({ top: window.scrollY + box.top - headOf(), behavior: 'smooth' })
}

function afterLoad() {
  const column = document.querySelector('[data-filter-column]')
  if (column?.matches(':hover')) column.addEventListener('mouseleave', release, { once: true })
  else release()
}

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
  // A filter's list has loaded (the URL changed): step back if the page is past it (desktops)
  const loaded = useRef(key)
  useEffect(() => {
    if (loaded.current === key) return
    loaded.current = key
    afterLoad()
  }, [key])

  const push = (url: string) => {
    toResults()
    holdHeight()
    startTransition(() => router.push(url, { scroll: false }))
  }
  const go = (s: Sel) => {
    setLive(s)
    const qs = toQuery(new URLSearchParams(key), s)
    push(qs ? `${pathname}?${qs}` : pathname)
  }

  return (
    <FiltersContext.Provider value={{ data, applied, live, go, push, pending }}>
      {children}
    </FiltersContext.Provider>
  )
}
