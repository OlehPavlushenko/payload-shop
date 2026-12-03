// The cabinet overview's tiles: Замовлення, Обране, Адреси, Профіль — each a link with its icon, a number (orders,
// saved products of this browser, addresses) and one line under it. The saved count arrives after the page loads,
// in a reserved place. Client component: useWishlist; lucide icons.
'use client'

import { Heart, MapPin, Package, UserRound, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { useWishlist } from '@/components/Wishlist'
import { pluralUk } from '@/lib/plural'

type Tile = { href: string; icon: LucideIcon; title: string; value: string; hint: string }

export function OverviewTiles({ orders, addresses, email }: { orders: number; addresses: number; email: string }) {
  const saved = useWishlist().length
  const tiles: Tile[] = [
    { href: '/orders', icon: Package, title: 'Замовлення', value: String(orders), hint: orders ? `${pluralUk(orders, ['замовлення', 'замовлення', 'замовлень'])} — статус і ТТН` : 'Тут зʼявляться ваші покупки' },
    { href: '/account/wishlist', icon: Heart, title: 'Обране', value: String(saved), hint: saved ? 'Збережені товари' : 'Тисніть ♡ на товарі, щоб зберегти' },
    { href: '/account/addresses', icon: MapPin, title: 'Адреси', value: String(addresses), hint: addresses ? 'Підставляються при оформленні' : 'Додайте — оформлення буде швидшим' },
    { href: '/account/profile', icon: UserRound, title: 'Профіль', value: '', hint: email },
  ]
  return (
    <ul className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {tiles.map(({ href, icon: Icon, title, value, hint }) => (
        <li key={href}>
          <Link
            className="group flex h-full min-h-32 flex-col gap-2 rounded-[var(--radius)] border bg-card p-4 transition-[border-color,box-shadow] hover:border-primary/50 hover:shadow-[0_8px_24px_-16px_rgb(30_60_30/0.35)]"
            href={href}
          >
            <span className="flex items-center justify-between">
              <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary">
                <Icon aria-hidden className="size-[18px]" strokeWidth={1.8} />
              </span>
              <b className="font-heading text-2xl leading-none text-heading tabular-nums">{value}</b>
            </span>
            <span className="font-semibold text-heading group-hover:text-primary">{title}</span>
            <span className="line-clamp-2 text-xs break-words text-muted-foreground">{hint}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
