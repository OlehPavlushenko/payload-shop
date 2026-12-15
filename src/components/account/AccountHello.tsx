// The cabinet's top (the breadcrumbs passed in, then initials, «Вітаємо, <ім’я>!», e-mail) from the (account) layout. On the overview it is
// the page's h1; on the other pages their own AccountHeading is the h1, so here it is plain text — and on phones it
// is left out there (the page starts with its own heading and «← Мій кабінет»). Client component: usePathname.
'use client'

import { usePathname } from 'next/navigation'
import React from 'react'

import { cn } from '@/utilities/cn'

type Props = { initials: string; greeting: string; email?: string | null; crumbs: React.ReactNode }

export function AccountHello({ initials, greeting, email, crumbs }: Props) {
  const overview = usePathname() === '/account'
  const Title = overview ? 'h1' : 'p'
  return (
    <div className={cn('container flex flex-col gap-4 pt-6 lg:pt-8', !overview && 'max-lg:hidden')}>
      {crumbs}
      <div className="flex items-center gap-3 border-b pb-6">
        <span
          aria-hidden
          className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 font-heading text-base font-bold text-primary"
        >
          {initials}
        </span>
        <div className="min-w-0">
          <Title className="font-heading text-2xl leading-tight font-bold text-heading">
            {greeting}
          </Title>
          <p className="truncate text-sm text-muted-foreground">{email}</p>
        </div>
      </div>
    </div>
  )
}
