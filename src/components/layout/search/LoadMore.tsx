// «Завантажити ще» cell of the catalog grid (the theme's load-more-cell): «Показано 24 з 61», a progress bar
// and the button, in a dashed box spanning the grid's row. The button is a real link to ?page=N+1 (the page
// then shows pages 1..N+1); with JS it navigates in place without scrolling and shows it is busy. On phones the
// newest batch is half-shown (components/catalog/PhoneBatch): there the first press opens the rest of it at once,
// and the count and bar show the phone's numbers. `href` null: nothing more to load (the cell is then for phones
// only). The button says how many come next: «Показати ще 12» (the phone's hidden half, or the next page — on
// phones half of it shows at first). Client component (next/navigation, useTransition).
'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useTransition } from 'react'

import { usePhoneBatch } from '@/components/catalog/PhoneBatch'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/utilities/cn'

const bar = (shown: number, total: number) => ({
  background: `linear-gradient(var(--heading) 0 0) 0 / ${Math.round((shown / total) * 100)}% 100% no-repeat, var(--border)`,
})

export function LoadMore({
  shown,
  total,
  href,
  perPage = 24,
}: {
  shown: number
  total: number
  href: string | null
  perPage?: number
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const { open, later, reveal } = usePhoneBatch()
  const phoneShown = open ? shown : shown - later
  // What the next press shows: desktop the next page; a phone the hidden half, then half of the next page
  const nextDesktop = Math.min(perPage, total - shown)
  const nextPhone = open ? Math.min(Math.ceil(perPage / 2), total - shown) : later
  const button = buttonVariants({ variant: 'outline', className: 'aria-busy:pointer-events-none aria-busy:opacity-60' })

  // Only the phone's hidden half is left: a plain button (desktops show everything already)
  if (!href) {
    if (open) return null
    return (
      <li className="col-span-full grid min-h-40 place-content-center justify-items-center gap-3 rounded-[var(--radius)] border border-dashed px-3 py-6 md:hidden">
        <p className="text-sm text-muted-foreground">
          Показано {phoneShown} з {total}
        </p>
        <span aria-hidden className="h-[3px] w-60 max-w-full rounded-full" style={bar(phoneShown, total)} />
        <button className={button} onClick={reveal} type="button">
          Показати ще {later}
        </button>
      </li>
    )
  }

  return (
    <li className="col-span-full grid min-h-40 place-content-center justify-items-center gap-3 rounded-[var(--radius)] border border-dashed px-3 py-6">
      <p className="text-sm text-muted-foreground">
        Показано <span className={cn(!open && 'max-md:hidden')}>{shown}</span>
        {!open && <span className="md:hidden">{phoneShown}</span>} з {total}
      </p>
      <span
        aria-hidden
        className={cn('h-[3px] w-60 max-w-full rounded-full', !open && 'max-md:hidden')}
        style={bar(shown, total)}
      />
      {!open && <span aria-hidden className="h-[3px] w-60 max-w-full rounded-full md:hidden" style={bar(phoneShown, total)} />}
      <Link
        aria-busy={pending}
        className={button}
        href={href}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
          e.preventDefault()
          // A phone with half of this batch still hidden: open it, no request
          if (!open && window.matchMedia('(max-width: 767px)').matches) return reveal()
          startTransition(() => router.push(href, { scroll: false }))
        }}
        scroll={false}
      >
        {pending ? (
          'Завантаження…'
        ) : (
          <>
            Показати ще <span className="max-md:hidden">{nextDesktop}</span>
            <span className="md:hidden">{nextPhone}</span>
          </>
        )}
      </Link>
    </li>
  )
}
