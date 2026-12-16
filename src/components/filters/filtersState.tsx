// Product filters' shared state: the page's data shape (FiltersData), the selection in the URL (FiltersProvider:
// router.push without scrolling, back to page 1, a pending flag), the context and its small readers.
// Uses next/navigation, lib/filters, lib/productFilters.
'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import React, { createContext, useContext, useMemo, useState, useTransition } from 'react'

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
  pending: boolean
}
export const FiltersContext = createContext<Ctx | null>(null)
export const useFilters = () => useContext(FiltersContext)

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
