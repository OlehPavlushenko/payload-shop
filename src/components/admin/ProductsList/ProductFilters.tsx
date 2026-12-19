'use client'
// The products list's «Бренд» and «Категорія» filters and its «Порядок» (client component) on the shared filters row
// (../ui/ListFilters: ?brand= / ?cat= / ?sort=, tab and search kept, back to page 1; «Скинути фільтри» clears brand
// and category, the order stays). The chosen tab is scrolled into view by ui/ChosenTab.
// The choices come from lib/products/adminList.server productFilters.
import React from 'react'

import { ListFilters, type ListChoice } from '@/components/admin/ui/ListFilters'
import type { FilterOption, ProductFilterOptions } from '@/lib/products/adminList.server'
import { PRODUCT_SORTS } from '@/lib/products/sorts'

type Props = ProductFilterOptions & {
  brand: number | null
  category: number | null
  /** The ?sort= key ('' = by name) */
  sort: string
}

const choices = (list: FilterOption[]): ListChoice[] =>
  list.map((o) => ({ value: String(o.id), label: o.label, group: o.group }))

export function ProductFilters({ brands, categories, brand, category, sort }: Props) {
  return (
    <ListFilters
      filters={[
        ...(brands.length
          ? [
              {
                key: 'brand',
                label: 'Бренд',
                all: 'Усі бренди',
                value: brand ? String(brand) : '',
                choices: choices(brands),
              },
            ]
          : []),
        ...(categories.length
          ? [
              {
                key: 'cat',
                label: 'Категорія',
                all: 'Усі категорії',
                value: category ? String(category) : '',
                choices: choices(categories),
              },
            ]
          : []),
      ]}
      order={{
        key: 'sort',
        label: 'Порядок',
        value: sort,
        choices: PRODUCT_SORTS.map((o) => ({ value: o.key, label: o.label })),
      }}
    />
  )
}
