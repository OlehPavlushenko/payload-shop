// Catalog results of the shop / category page (the theme's facets toolbar + grid): the filters slot (button +
// active chips in a second row), «N товарів», «Сортувати»
// and the grid density toggle (4 columns or 3 bigger cards on desktop, 3/2 on tablets; from tablets only,
// remembered in localStorage), then the product grid (2 columns on phones) with the «Завантажити ще» cell
// passed as `more`. Sticks the toolbar under the header on phones and tablets. Client component; the cards
// come from the server as children.
'use client'

import React, { useEffect, useState } from 'react'

import { cn } from '@/utilities/cn'

import { SortSelect } from './SortSelect'

const KEY = 'catalog:density'

function Bars({ n, tablet }: { n: number; tablet: number }) {
  return (
    <span aria-hidden className="flex h-3.5 gap-0.5">
      {Array.from({ length: n }, (_, i) => (
        <span className={cn('w-[3px] rounded-[1px] bg-current', i >= tablet && 'lg:block hidden')} key={i} />
      ))}
    </span>
  )
}

export function CatalogResults({
  countLabel,
  showDensity,
  children,
  more,
  filters,
}: {
  filters?: React.ReactNode
  countLabel: string
  showDensity: boolean
  children: React.ReactNode
  more?: React.ReactNode
}) {
  const [density, setDensity] = useState<'many' | 'few'>('many')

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
        density === d ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-heading',
      )}
      onClick={() => choose(d)}
      type="button"
    >
      {bars}
    </button>
  )

  return (
    <>
      <div className="sticky top-0 z-[3] -mx-[clamp(1rem,4vw,3rem)] mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 bg-background px-[clamp(1rem,4vw,3rem)] py-2 lg:static lg:mx-0 lg:bg-transparent lg:px-0 lg:py-0">
        {filters}
        <p className="hidden text-sm text-muted-foreground md:block" role="status">
          {countLabel}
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
      <ul
        className={cn(
          'grid grid-cols-2 gap-x-4 gap-y-8 lg:gap-x-6 lg:gap-y-12',
          density === 'few' ? 'md:grid-cols-2 lg:grid-cols-3' : 'md:grid-cols-3 lg:grid-cols-4',
        )}
        data-density={density}
      >
        {children}
        {more}
      </ul>
    </>
  )
}
