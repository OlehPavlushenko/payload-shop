// The account tabs under «Мій кабінет»: Замовлення (/orders), Особисті дані (/account), Обране (/wishlist) and
// «Вийти» (/logout); the current one is underlined in green. Scrolls sideways on a phone. Client component
// (usePathname).
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React from 'react'

import { cn } from '@/utilities/cn'

const TABS = [
  { href: '/orders', label: 'Замовлення', match: (p: string) => p.startsWith('/orders') },
  { href: '/account', label: 'Особисті дані', match: (p: string) => p.startsWith('/account') },
  { href: '/wishlist', label: 'Обране', match: (p: string) => p === '/wishlist' },
]

export const AccountNav: React.FC<{ className?: string }> = ({ className }) => {
  const pathname = usePathname()
  return (
    <nav aria-label="Кабінет" className={cn('-mx-4 overflow-x-auto px-4', className)}>
      <ul className="flex gap-6 text-[15px] whitespace-nowrap">
        {TABS.map((t) => (
          <li key={t.href}>
            <Link
              aria-current={t.match(pathname) ? 'page' : undefined}
              className={cn(
                'inline-block border-b-2 pb-3 font-medium transition-colors',
                t.match(pathname) ? 'border-primary text-heading' : 'border-transparent text-muted-foreground hover:text-heading',
              )}
              href={t.href}
            >
              {t.label}
            </Link>
          </li>
        ))}
        <li>
          <Link className="inline-block border-b-2 border-transparent pb-3 text-muted-foreground hover:text-heading" href="/logout">
            Вийти
          </Link>
        </li>
      </ul>
    </nav>
  )
}
