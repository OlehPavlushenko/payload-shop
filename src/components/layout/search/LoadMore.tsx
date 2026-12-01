// «Завантажити ще» cell of the catalog grid (the theme's load-more-cell): «Показано 16 з 23», a progress bar
// and the button, in a dashed box spanning the grid's row. The button is a real link to ?page=N+1 (the page
// then shows pages 1..N+1); with JS it navigates in place without scrolling and shows it is busy.
// Client component (next/navigation, useTransition).
'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import React, { useTransition } from 'react'

import { buttonVariants } from '@/components/ui/button'

export function LoadMore({ shown, total, href }: { shown: number; total: number; href: string }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const progress = Math.round((shown / total) * 100)

  return (
    <li className="col-span-full grid min-h-40 place-content-center justify-items-center gap-3 rounded-[var(--radius)] border border-dashed px-3 py-6">
      <p className="text-sm text-muted-foreground">
        Показано {shown} з {total}
      </p>
      <span
        aria-hidden
        className="h-[3px] w-60 max-w-full rounded-full bg-border"
        style={{ background: `linear-gradient(var(--heading) 0 0) 0 / ${progress}% 100% no-repeat, var(--border)` }}
      />
      <Link
        aria-busy={pending}
        className={buttonVariants({ variant: 'outline', className: 'aria-busy:pointer-events-none aria-busy:opacity-60' })}
        href={href}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
          e.preventDefault()
          startTransition(() => router.push(href, { scroll: false }))
        }}
        scroll={false}
      >
        {pending ? 'Завантаження…' : 'Завантажити ще'}
      </Link>
    </li>
  )
}
