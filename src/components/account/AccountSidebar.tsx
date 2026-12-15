// The buyer's cabinet menu: Огляд, Мої замовлення (with the count), Мої підписки (app «subscriptions»), Обране (the saved list in this browser, shown
// inside the cabinet), Бонуси, Адреси, Профіль and «Вийти». A column on the left from 1024 px (the current item on a soft green background).
// Phones: the overview IS the menu — a card of big rows with the counts and a ›, every item in sight (a sideways row
// of pills hid most of them and the current one); the other pages start with a switcher card «Мій кабінет · <розділ> ⌄»
// that unfolds the same list in place (closed again on the next page). Client component: usePathname for the current
// item, useWishlist for the saved count; lucide icons.
'use client'

import {
  ChevronDown,
  ChevronRight,
  Heart,
  LayoutGrid,
  LogOut,
  MapPin,
  Package,
  Repeat,
  Sparkles,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { useState } from 'react'

import { useWishlist } from '@/components/Wishlist'
import { cn } from '@/utilities/cn'

type Item = {
  href: string
  label: string
  icon: LucideIcon
  count?: number
  match: (p: string) => boolean
}

export function AccountSidebar({
  orders,
  subscriptions = false,
}: {
  orders: number
  subscriptions?: boolean
}) {
  const path = usePathname()
  const saved = useWishlist().length
  const items: Item[] = [
    { href: '/account', label: 'Огляд', icon: LayoutGrid, match: (p) => p === '/account' },
    {
      href: '/orders',
      label: 'Мої замовлення',
      icon: Package,
      count: orders,
      match: (p) => p.startsWith('/orders'),
    },
    ...(subscriptions
      ? [
          {
            href: '/account/subscriptions',
            label: 'Мої підписки',
            icon: Repeat,
            match: (p: string) => p.startsWith('/account/subscriptions'),
          },
        ]
      : []),
    {
      href: '/account/wishlist',
      label: 'Обране',
      icon: Heart,
      count: saved,
      match: (p) => p.startsWith('/account/wishlist'),
    },
    {
      href: '/account/bonuses',
      label: 'Бонуси',
      icon: Sparkles,
      match: (p) => p.startsWith('/account/bonuses'),
    },
    {
      href: '/account/addresses',
      label: 'Адреси',
      icon: MapPin,
      match: (p) => p.startsWith('/account/addresses'),
    },
    {
      href: '/account/profile',
      label: 'Профіль',
      icon: UserRound,
      match: (p) => p.startsWith('/account/profile'),
    },
  ]
  const overview = path === '/account'
  // Phones off the overview: the list is folded under the switcher card
  // (opened on this path only: the next page starts folded)
  const [openAt, setOpenAt] = useState<string | null>(null)
  const open = openAt === path
  const current = items.find((i) => i.match(path))
  const folded = !overview && !open
  return (
    <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
      <nav aria-label="Кабінет">
        {!overview && (
          <button
            aria-controls="account-menu"
            aria-expanded={open}
            className={cn(
              'flex h-14 w-full items-center gap-3 border bg-card px-4 text-left text-[15px] transition-colors lg:hidden',
              open ? 'rounded-t-(--radius) border-b-0' : 'rounded-(--radius)',
            )}
            onClick={() => setOpenAt(open ? null : path)}
            type="button"
          >
            <LayoutGrid aria-hidden className="size-4.5 shrink-0 text-primary" strokeWidth={1.8} />
            <span className="font-semibold text-heading">Мій кабінет</span>
            <span className="ml-auto truncate text-muted-foreground">
              {open ? 'Розділи' : current?.label}
            </span>
            <ChevronDown
              aria-hidden
              className={cn(
                'size-4 shrink-0 text-muted-foreground transition-transform',
                open && 'rotate-180',
              )}
            />
          </button>
        )}
        <ul
          className={cn(
            'flex flex-col overflow-hidden rounded-(--radius) border bg-card lg:gap-1 lg:overflow-visible lg:rounded-none lg:border-0 lg:bg-transparent',
            !overview && 'max-lg:rounded-t-none',
            folded && 'max-lg:hidden',
          )}
          id="account-menu"
        >
          {items.map(({ href, label, icon: Icon, count, match }) => {
            const on = match(path)
            return (
              <li
                className={cn(
                  'border-b last:border-b-0 lg:border-0',
                  href === '/account' && overview && 'max-lg:hidden',
                )}
                key={href}
              >
                <Link
                  aria-current={on ? 'page' : undefined}
                  className={cn(
                    'flex h-14 items-center gap-3 px-4 text-[15px] whitespace-nowrap transition-colors lg:h-11 lg:rounded-[calc(var(--radius)*0.8)]',
                    on
                      ? 'font-semibold text-heading lg:bg-primary/10'
                      : 'text-foreground hover:text-heading lg:hover:bg-card',
                  )}
                  href={href}
                >
                  <Icon
                    aria-hidden
                    className={cn(
                      'size-4.5 shrink-0',
                      on ? 'text-primary' : 'text-muted-foreground',
                    )}
                    strokeWidth={1.8}
                  />
                  <span className="flex-1">{label}</span>
                  {/* The count's place is kept (the saved count arrives after the page loads): no jump */}
                  {count !== undefined && (
                    <span
                      className={cn(
                        'min-w-6 rounded-full bg-secondary px-2 text-center text-xs leading-5 font-semibold text-heading tabular-nums',
                        !count && 'invisible',
                      )}
                    >
                      {count}
                    </span>
                  )}
                  <ChevronRight aria-hidden className="size-4 text-muted-foreground lg:hidden" />
                </Link>
              </li>
            )
          })}
          <li className="lg:mt-3 lg:border-t lg:pt-3">
            <Link
              className="flex h-14 items-center gap-3 px-4 text-[15px] whitespace-nowrap text-muted-foreground transition-colors hover:text-destructive lg:h-11 lg:rounded-[calc(var(--radius)*0.8)]"
              href="/logout"
            >
              <LogOut aria-hidden className="size-4.5" strokeWidth={1.8} />
              Вийти
            </Link>
          </li>
        </ul>
      </nav>
    </aside>
  )
}
