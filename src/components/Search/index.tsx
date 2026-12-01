// Product search box: sends the query to /shop?q=. With `terms` (Header global → popular searches) it shows
// them as chips under the field while it has focus. Uses next/navigation.
'use client'

import { SearchIcon } from 'lucide-react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import React from 'react'

import { cn } from '@/utilities/cn'
import { createUrl } from '@/utilities/createUrl'

type Props = {
  className?: string
  terms?: string[]
}

export const Search: React.FC<Props> = ({ className, terms = [] }) => {
  const router = useRouter()
  const searchParams = useSearchParams()

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const search = (e.currentTarget.elements.namedItem('search') as HTMLInputElement).value.trim()
    const newParams = new URLSearchParams(searchParams.toString())
    if (search) newParams.set('q', search)
    else newParams.delete('q')
    ;(document.activeElement as HTMLElement | null)?.blur()
    router.push(createUrl('/shop', newParams))
  }

  return (
    <form role="search" className={cn('group relative w-full', className)} onSubmit={onSubmit}>
      <SearchIcon
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <input
        autoComplete="off"
        className="h-11 w-full rounded-[var(--radius)] border border-input bg-card pr-4 pl-10 text-sm text-heading transition-colors placeholder:text-muted-foreground hover:border-muted-foreground/40 focus:border-primary focus:outline-none"
        defaultValue={searchParams?.get('q') || ''}
        key={searchParams?.get('q')}
        name="search"
        aria-label="Пошук товарів"
        placeholder="Знайти продукт"
        type="search"
      />
      {terms.length > 0 && (
        <div className="invisible absolute top-full right-0 left-0 z-30 pt-2 opacity-0 transition-[opacity,visibility] duration-150 group-focus-within:visible group-focus-within:opacity-100">
          <div className="rounded-[var(--radius)] border bg-card p-4 shadow-lg">
            <p className="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
              Популярні запити
            </p>
            <ul className="flex flex-wrap gap-2">
              {terms.map((term) => (
                <li key={term}>
                  <Link
                    href={createUrl('/shop', new URLSearchParams({ q: term }))}
                    className="inline-flex h-8 items-center rounded-full bg-secondary px-3 text-sm text-heading transition-colors hover:bg-primary hover:text-primary-foreground"
                    onClick={() => (document.activeElement as HTMLElement | null)?.blur()}
                  >
                    {term}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </form>
  )
}
