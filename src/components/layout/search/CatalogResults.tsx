// Catalogue results of the shop / category / search pages (the theme's facets layout): on desktop the filters
// column on the left (components/filters, applied at once) and on the right «N товарів», «Сортувати» and the
// grid density toggle (4 columns or 3 bigger cards from 1376 px; remembered in localStorage), then the
// grid; on phones and tablets a toolbar sticking under the header — «Фільтри (N)» (bottom sheet), the count,
// the sort — and the applied filters as chips above the grid (2 columns on phones). `more` is the «Завантажити
// ще» cell, `footer` goes under the grid (the search page's page links). While a filter change loads, the grid
// dims in place. Above the grid the quick chips (one-tap popular filters, by the manager's setup). Client
// component; the cards come from the server as children. `plain`: no filters, sort or count — just the grid (up
// to 3 bigger cards a row), for a landing with a few products. A single product (a narrow search) gets no filters.
'use client'

import React, { useEffect, useState } from 'react'

import {
  ActiveChips,
  FilterButton,
  FiltersProvider,
  FilterSidebar,
  QuickChips,
  useFiltersPending,
  useLiveTotal,
  type FiltersData,
} from '@/components/filters/ProductFilters'
import { pluralUk } from '@/lib/plural'
import { cn } from '@/utilities/cn'

import { SortSelect } from './SortSelect'

const KEY = 'catalog:density'

function Bars({ n, tablet }: { n: number; tablet: number }) {
  return (
    <span aria-hidden className="flex h-3.5 gap-0.5">
      {Array.from({ length: n }, (_, i) => (
        <span
          className={cn('w-[3px] rounded-[1px] bg-current', i >= tablet && 'hidden 2xl:block')}
          key={i}
        />
      ))}
    </span>
  )
}

type Props = {
  filters: FiltersData
  total: number
  showDensity: boolean
  children: React.ReactNode
  more?: React.ReactNode
  footer?: React.ReactNode
  plain?: boolean
}

export function CatalogResults(props: Props) {
  return (
    <FiltersProvider data={props.filters}>
      <Results {...props} />
    </FiltersProvider>
  )
}

function Results({ filters, total, showDensity, children, more, footer, plain }: Props) {
  const [density, setDensity] = useState<'many' | 'few'>('many')
  const pending = useFiltersPending()
  const live = useLiveTotal(total)
  const noun = filters.noun ?? ['товар', 'товари', 'товарів']
  // One product (a narrow search): nothing to filter — no empty «Фільтри» column, no button (fixed for the page)
  const filterable = (filters.products?.length ?? 0) > 1

  useEffect(() => {
    try {
      if (showDensity && localStorage.getItem(KEY) === 'few') setDensity('few')
    } catch {}
  }, [showDensity])

  const choose = (d: 'many' | 'few') => {
    setDensity(d)
    try {
      localStorage.setItem(KEY, d)
    } catch {}
  }

  const button = (d: 'many' | 'few', label: string, bars: React.ReactNode) => (
    <button
      aria-label={label}
      aria-pressed={density === d}
      className={cn(
        'grid h-[30px] w-8 cursor-pointer place-items-center rounded-[var(--radius)] transition-colors',
        density === d
          ? 'bg-primary text-primary-foreground'
          : 'text-muted-foreground hover:text-heading',
      )}
      onClick={() => choose(d)}
      type="button"
    >
      {bars}
    </button>
  )

  if (plain)
    return (
      <div>
        <ul
          className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 lg:gap-x-6"
          data-density="few"
        >
          {children}
          {more}
        </ul>
        {footer}
      </div>
    )

  return (
    <div className={cn('grid gap-x-10 lg:items-start', filterable && 'lg:grid-cols-[248px_minmax(0,1fr)]')}>
      {filterable && <FilterSidebar />}
      <div className="min-w-0">
        <div className="sticky top-0 z-[3] -mx-[clamp(1rem,4vw,3rem)] mb-4 flex items-center gap-x-3 bg-background px-[clamp(1rem,4vw,3rem)] py-2 lg:static lg:mx-0 lg:min-h-8 lg:bg-transparent lg:px-0 lg:py-0 lg:pb-2">
          {filterable && <FilterButton />}
          <p
            aria-live="polite"
            className="hidden text-sm text-muted-foreground tabular-nums sm:block"
          >
            {live} {pluralUk(live, noun)}
          </p>
          <div className="ml-auto flex items-center gap-3">
            <SortSelect />
            {showDensity && (
              <div
                aria-label="Вигляд сітки"
                className="hidden gap-0.5 rounded-[var(--radius)] border p-0.5 md:inline-flex"
                role="group"
              >
                {button('few', 'Більші картки', <Bars n={3} tablet={2} />)}
                {button('many', 'Більше карток', <Bars n={4} tablet={3} />)}
              </div>
            )}
          </div>
        </div>
        <QuickChips />
        <ActiveChips />
        <ul
          aria-busy={pending}
          className={cn(
            'grid grid-cols-2 gap-x-4 gap-y-8 transition-opacity lg:gap-x-6 lg:gap-y-12',
            density === 'few' ? 'md:grid-cols-2 2xl:grid-cols-3' : 'sm:grid-cols-3 2xl:grid-cols-4',
            pending && 'opacity-50',
          )}
          data-density={density}
        >
          {children}
          {more}
        </ul>
        {footer}
      </div>
    </div>
  )
}
