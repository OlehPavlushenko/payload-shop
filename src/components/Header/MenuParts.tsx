// Pieces of the phone menu (./MobileMenuPanel): the round picture of a section row (./MenuThumb photo, else an icon
// by the section's name), the cabinet card (a guest: what an account gives + «Увійти» / «Реєстрація»; a buyer:
// greeting, tiles Замовлення · Обране (count) · Адреси · Профіль, «Вийти») and «Допомога з вибором» (phone, hours,
// Telegram / Viber; Instagram takes the free place when one of them is missing). Uses the Auth provider, Wishlist, lucide icons.
'use client'

import {
  BookOpen,
  Clock,
  Gift,
  Heart,
  Instagram,
  MapPin,
  Package,
  Percent,
  Phone,
  Send,
  Sparkles,
  Tag,
  User,
} from 'lucide-react'
import Link from 'next/link'
import React from 'react'

import { useWishlist } from '@/components/Wishlist'
import type { MenuThumb } from '@/lib/menuThumbs.server'
import { useAuth } from '@/providers/Auth'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'

import { EtsyLink } from './EtsyLink'
import type { MenuHelp } from './MobileMenu'

// A section without a picture gets an icon by its name (brands, blog, sales, sets), else a sparkle
function iconFor(label: string) {
  const l = label.toLowerCase()
  if (l.includes('бренд')) return Tag
  if (l.includes('блог') || l.includes('статт')) return BookOpen
  if (l.includes('акці') || l.includes('знижк') || l.includes('розпрод')) return Percent
  if (/^про (мене|нас)/.test(l)) return Heart
  if (/набор|набір|подар|сертиф/.test(l)) return Gift
  return Sparkles
}

/** `accent`: the gift certificate's row, in the sale colour (as in the desktop menu). */
export function Round({
  thumb,
  label,
  accent,
}: {
  thumb?: MenuThumb
  label: string
  accent?: boolean
}) {
  return (
    <span
      aria-hidden
      className={cn(
        'relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-full text-base font-semibold text-primary',
        thumb?.contain ? 'border bg-white' : 'bg-secondary',
        accent && 'bg-sale/10 text-sale',
      )}
    >
      {thumb ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          className={cn(
            'absolute inset-0 size-full',
            thumb.contain ? 'object-contain p-1.5' : 'object-cover',
          )}
          decoding="async"
          src={sizedImage(thumb.src, 128)}
        />
      ) : (
        React.createElement(iconFor(label), {
          'aria-hidden': true,
          className: 'size-5',
          strokeWidth: 1.75,
        })
      )}
    </span>
  )
}

/** The cabinet card under the sections */
export function MenuCabinet() {
  const { user } = useAuth()
  const saved = useWishlist().length
  return (
    <div className="px-5 pt-5">
      {user ? (
        <div className="rounded-[calc(var(--radius)*1.4)] bg-secondary p-4">
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="grid size-11 shrink-0 place-items-center rounded-full bg-primary text-base font-semibold text-primary-foreground"
            >
              {(user.name || user.email || '?').slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[15px] font-semibold text-heading">
                Вітаємо{user.name ? `, ${user.name}` : ''}!
              </span>
              <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
            </span>
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-2">
            {[
              { href: '/orders', label: 'Замовлення', icon: Package },
              { href: '/wishlist', label: 'Обране', icon: Heart, count: saved },
              { href: '/account/addresses', label: 'Адреси', icon: MapPin },
              { href: '/account', label: 'Профіль', icon: User },
            ].map(({ href, label, icon: Icon, count }) => (
              <li key={href}>
                <Link
                  className="flex h-12 items-center gap-2.5 rounded-lg bg-card px-3 text-sm font-medium text-heading transition-colors active:bg-muted"
                  href={href}
                >
                  <Icon aria-hidden className="size-4.5 text-primary" strokeWidth={1.75} />
                  <span className="flex-1">{label}</span>
                  {!!count && (
                    <span className="rounded-full bg-primary/10 px-1.5 text-xs font-semibold text-primary tabular-nums">
                      {count}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
          <Link
            className="mt-3 inline-block text-sm text-muted-foreground underline underline-offset-4"
            href="/logout"
          >
            Вийти
          </Link>
        </div>
      ) : (
        <div className="rounded-[calc(var(--radius)*1.4)] bg-secondary p-4">
          <p className="text-[15px] font-semibold text-heading">Особистий кабінет</p>
          <p className="mt-1 text-sm leading-snug text-muted-foreground">
            Бонуси за покупки, історія замовлень і обране на всіх пристроях.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Link
              className="flex h-11 items-center justify-center rounded-lg bg-primary text-sm font-semibold text-primary-foreground"
              href="/login"
            >
              Увійти
            </Link>
            <Link
              className="flex h-11 items-center justify-center rounded-lg border border-heading/15 bg-card text-sm font-semibold text-heading"
              href="/create-account"
            >
              Реєстрація
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}

/** «Допомога з вибором» at the bottom of the main panel (nothing when the shop has no phone / messengers) */
export function MenuHelpBlock({ help }: { help?: MenuHelp }) {
  const tel = help?.phone ? `tel:${help.phone.replace(/[^\d+]/g, '')}` : null
  // Two buttons in a row: Instagram only where a messenger's place is free
  const instagram = help?.telegram && help?.viber ? null : help?.instagram
  if (!tel && !help?.telegram && !help?.viber && !instagram && !help?.etsy) return null
  return (
    <div className="mt-auto px-5 pt-6 pb-8">
      <p className="mb-2 text-xs font-semibold tracking-[0.08em] text-muted-foreground uppercase">
        Допомога з вибором
      </p>
      {tel && (
        <a
          className="flex items-center gap-2.5 text-lg font-semibold text-heading tabular-nums"
          href={tel}
        >
          <Phone aria-hidden className="size-4.5 text-primary" strokeWidth={1.75} />
          {help?.phone}
        </a>
      )}
      {help?.hours && (
        <p className="mt-1 flex items-center gap-2.5 text-sm text-muted-foreground">
          <Clock aria-hidden className="size-4.5" strokeWidth={1.75} />
          {help.hours}
        </p>
      )}
      {(help?.telegram || help?.viber || instagram) && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          {help?.telegram && (
            <a
              className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#1878AB] text-sm font-semibold text-white"
              href={help.telegram}
              rel="noopener"
              target="_blank"
            >
              <Send aria-hidden className="size-4" /> Telegram
            </a>
          )}
          {help?.viber && (
            <a
              className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#6650E0] text-sm font-semibold text-white"
              href={help.viber}
            >
              <Phone aria-hidden className="size-4" /> Viber
            </a>
          )}
          {instagram && (
            <a
              className="flex h-11 items-center justify-center gap-2 rounded-full bg-linear-to-r from-[#833AB4] to-[#C13584] text-sm font-semibold text-white"
              href={instagram}
              rel="noopener"
              target="_blank"
            >
              <Instagram aria-hidden className="size-4" /> Instagram
            </a>
          )}
        </div>
      )}
      {help?.etsy && <EtsyLink className="mt-2 h-11 w-full" href={help.etsy} />}
    </div>
  )
}
