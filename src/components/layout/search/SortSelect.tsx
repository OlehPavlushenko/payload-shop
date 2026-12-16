// Shop sort control: «Сортувати» + a native select of ./sortOptions (the label hides on phones: the value
// says what it is). Changing it updates ?sort= and goes back to the first page, keeping the other params; inside
// the catalogue's filters it goes through their transition (filters/filtersState push). Uses next/navigation.
'use client'

import { ChevronDown } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import React from 'react'

import { useFilters } from '@/components/filters/filtersState'

import { sortOptions } from './sortOptions'

export function SortSelect() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const current = searchParams.get('sort') ?? ''
  // In a filtered catalogue the sort goes through the filters' transition (the grid dims, nothing jumps)
  const filters = useFilters()

  function onChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const params = new URLSearchParams(searchParams.toString())
    if (e.target.value) params.set('sort', e.target.value)
    else params.delete('sort')
    params.delete('page')
    const qs = params.toString()
    const url = qs ? `${pathname}?${qs}` : pathname
    if (filters) filters.push(url)
    else router.push(url, { scroll: false })
  }

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="hidden text-muted-foreground md:inline">Сортувати</span>
      <span className="relative">
        <select
          aria-label="Сортування"
          className="h-10 cursor-pointer appearance-none rounded-lg border border-border bg-background pr-8 pl-3 text-sm font-medium text-heading hover:border-muted-foreground/40 focus:border-primary focus:outline-none"
          onChange={onChange}
          value={current}
        >
          {sortOptions.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-heading" />
      </span>
    </label>
  )
}
