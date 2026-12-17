'use client'
// The products list's «Бренд» and «Категорія» filters and its «Порядок» (client component): selects under the tabs;
// a choice opens the list with ?brand= / ?cat= / ?sort= (tab and search kept, back to page 1), «Скинути фільтри» clears
// brand and category (on a phone a «×» square beside «Категорія», always in its place; the order stays). On load the chosen tab is scrolled into view (the tabs
// are one scrolling row on phones).
// The choices come from lib/products/adminList.server productFilters. Styles: ./index.scss (.products-list__filters).
import { useRouter } from 'next/navigation'
import React, { useEffect, useRef, useTransition } from 'react'

import type { FilterOption, ProductFilterOptions } from '@/lib/products/adminList.server'
import { PRODUCT_SORTS } from '@/lib/products/sorts'

type Props = ProductFilterOptions & {
  brand: number | null
  category: number | null
  /** The ?sort= key ('' = by name) */
  sort: string
}

const option = (o: FilterOption) => (
  <option key={o.id} value={o.id}>
    {o.label}
  </option>
)

/** Options in their optgroups, in the given order (no group = plain options). */
const groups = (options: FilterOption[]) => {
  const out: [string, FilterOption[]][] = []
  for (const o of options) {
    const g = o.group ?? ''
    const last = out[out.length - 1]
    if (last && last[0] === g) last[1].push(o)
    else out.push([g, [o]])
  }
  return out
}

export function ProductFilters({ brands, categories, brand, category, sort }: Props) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const row = useRef<HTMLDivElement>(null)

  // The tabs row scrolls sideways on phones: show the chosen tab (the page itself never scrolls)
  useEffect(() => {
    const tabs = row.current?.parentElement?.querySelector<HTMLElement>('.orders-list__tabs')
    const on = tabs?.querySelector<HTMLElement>('[aria-current]')
    if (tabs && on && tabs.scrollWidth > tabs.clientWidth)
      tabs.scrollLeft = on.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2
  }, [])

  const go = (changes: Record<string, number | string | null>) => {
    const p = new URLSearchParams(window.location.search)
    p.delete('page')
    for (const [k, v] of Object.entries(changes)) {
      if (v) p.set(k, String(v))
      else p.delete(k)
    }
    const s = p.toString()
    start(() => router.push(`${window.location.pathname}${s ? `?${s}` : ''}`))
  }

  const select = (
    label: string,
    key: string,
    value: number | null,
    options: FilterOption[],
    all: string,
  ) => (
    <label className={`products-list__filter${value ? ' is-on' : ''}`}>
      <span>{label}</span>
      <select
        // Uncontrolled: the choice stays shown while the list loads; a new value from the server remounts it
        defaultValue={value ?? ''}
        key={value ?? ''}
        onChange={(e) => go({ [key]: Number(e.target.value) || null })}
      >
        <option value="">{all}</option>
        {groups(options).map(([group, list]) =>
          group ? (
            <optgroup key={group} label={group}>
              {list.map(option)}
            </optgroup>
          ) : (
            list.map(option)
          ),
        )}
      </select>
    </label>
  )

  return (
    <div aria-busy={pending} className="products-list__filters" ref={row}>
      {brands.length > 0 && select('Бренд', 'brand', brand, brands, 'Усі бренди')}
      {categories.length > 0 && select('Категорія', 'cat', category, categories, 'Усі категорії')}
      {/* Reserved space: the button only fades in, the row never shifts */}
      <button
        aria-label="Скинути фільтри"
        className="op-btn op-btn--ghost products-list__reset"
        disabled={!brand && !category}
        onClick={() => go({ brand: null, cat: null })}
        type="button"
      >
        <span className="products-list__reset-text">Скинути фільтри</span>
        <span aria-hidden className="products-list__reset-x">
          ×
        </span>
      </button>
      <label className="products-list__filter products-list__sort">
        <span>Порядок</span>
        <select
          defaultValue={sort}
          key={sort}
          onChange={(e) => go({ sort: e.target.value || null })}
        >
          {PRODUCT_SORTS.map((o) => (
            <option key={o.key} value={o.key}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
