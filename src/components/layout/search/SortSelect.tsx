// Shop sort control: «Сортувати» + a native select of the sort options (src/lib/constants). Changing it
// updates ?sort= and goes back to page 1, keeping the other params. Uses next/navigation.
'use client'

import { ChevronDown } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import React from 'react'

import { sorting } from '@/lib/constants'

export function SortSelect() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const current = searchParams.get('sort') ?? ''

  function onChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const params = new URLSearchParams(searchParams.toString())
    if (e.target.value) params.set('sort', e.target.value)
    else params.delete('sort')
    params.delete('page')
    const qs = params.toString()
    router.push(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }

  return (
    <label className="flex items-center gap-3 text-sm">
      <span className="hidden text-muted-foreground sm:inline">Сортувати</span>
      <span className="relative">
        <select
          aria-label="Сортування"
          className="h-10 appearance-none rounded-[var(--radius)] border border-input bg-card pr-9 pl-3 text-sm text-heading hover:border-muted-foreground/40 focus:border-primary focus:outline-none"
          onChange={onChange}
          value={current}
        >
          {sorting.map((s) => (
            <option key={s.slug ?? 'default'} value={s.slug ?? ''}>
              {s.title}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
      </span>
    </label>
  )
}
