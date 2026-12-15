// The cabinet overview's tiles: Замовлення, Обране, Бонуси, Адреси, Профіль — each a link with its icon, a number
// (orders, saved products of this browser, bonuses, addresses) and one line under it. The saved count arrives after the page loads,
// in a reserved place. Client component: useWishlist; lucide icons.
'use client'

import { Heart, MapPin, Package, Sparkles, UserRound, type LucideIcon } from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { useWishlist } from '@/components/Wishlist'
import { pluralUk } from '@/lib/plural'
import { cn } from '@/utilities/cn'

type Tile = { href: string; icon: LucideIcon; title: string; value: string; hint: string }

export function OverviewTiles({
  orders,
  addresses,
  email,
  bonuses,
}: {
  orders: number
  addresses: number
  email: string
  /** Kopecks; null when the programme is off. */ bonuses?: number | null
}) {
  const saved = useWishlist().length
  const tiles: Tile[] = [
    {
      href: '/orders',
      icon: Package,
      title: 'Замовлення',
      value: String(orders),
      hint: orders
        ? `${pluralUk(orders, ['замовлення', 'замовлення', 'замовлень'])} — статус і ТТН`
        : 'Тут зʼявляться ваші покупки',
    },
    {
      href: '/account/wishlist',
      icon: Heart,
      title: 'Обране',
      value: String(saved),
      hint: saved ? 'Збережені товари' : 'Тисніть ♡ на товарі, щоб зберегти',
    },
    ...(bonuses != null
      ? [
          {
            href: '/account/bonuses',
            icon: Sparkles,
            title: 'Бонуси',
            value: String(Math.round(bonuses / 100)),
            hint: bonuses
              ? `= ${Math.round(bonuses / 100)} ₴ на наступне замовлення`
              : 'Нараховуються за кожну покупку',
          },
        ]
      : []),
    {
      href: '/account/addresses',
      icon: MapPin,
      title: 'Адреси',
      value: String(addresses),
      hint: addresses ? 'Підставляються при оформленні' : 'Додайте для швидшого замовлення',
    },
    { href: '/account/profile', icon: UserRound, title: 'Профіль', value: '', hint: email },
  ]
  return (
    // Phones and tablets: the menu list above already leads to the same places (with the counts) — the tiles are desktop-only
    <ul
      className={cn(
        'grid grid-cols-2 gap-3 max-lg:hidden',
        tiles.length > 4 ? 'md:grid-cols-3 xl:grid-cols-5' : 'md:grid-cols-4',
      )}
    >
      {tiles.map(({ href, icon: Icon, title, value, hint }, i) => (
        <li
          className={cn(tiles.length % 2 && i === tiles.length - 1 && 'col-span-2 md:col-span-1')}
          key={href}
        >
          <Link
            className="group flex h-full min-h-32 flex-col gap-2 rounded-(--radius) border bg-card p-4 transition-[border-color,box-shadow] hover:border-primary/50 hover:shadow-[0_8px_24px_-16px_rgb(30_60_30/0.35)]"
            href={href}
          >
            <span className="flex items-center justify-between">
              <span className="grid size-9 place-items-center rounded-full bg-primary/10 text-primary">
                <Icon aria-hidden className="size-4.5" strokeWidth={1.8} />
              </span>
              <b className="font-heading text-2xl leading-none text-heading tabular-nums">
                {value}
              </b>
            </span>
            <span className="font-semibold text-heading group-hover:text-primary">{title}</span>
            <span className="line-clamp-2 text-xs wrap-break-word text-muted-foreground">
              {hint}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
