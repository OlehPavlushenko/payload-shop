// The phone menu's sheet (from the left, two panels), loaded on demand by ./MobileMenu (the ☰ button, which keeps
// whether it is open and closes it on a page change or at ≥768 px).
// - Main panel: the logo and a round close button; a search field (opens the phone search sheet,
//   components/Search via the `search:open` event); the Header global's sections as rows with a round photo
//   (./MenuThumb pictures, an icon by the section's name when there is none) and a chevron; the cabinet as a
//   card (a guest: what an account gives + «Увійти» / «Реєстрація»; a buyer: greeting and tiles Замовлення ·
//   Обране (count) · Адреси · Профіль, «Вийти»); help at the bottom: the phone, working hours, Telegram / Viber.
// - A section with sub-items slides in its own panel (drill-down, like Dawn): «Назад», the section's name,
//   «Усе в розділі», the sub-categories as photo tiles in two columns (brand logos whole on white) and the
//   section's promo as a wide card.
// The hidden panel is inert; focus moves to «Назад» and back to the row.
// Uses ui/sheet, the Auth provider, Wishlist (count), lucide icons.
'use client'

import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Clock,
  Gift,
  Heart,
  MapPin,
  Package,
  Percent,
  Phone,
  Search,
  Send,
  Sparkles,
  Tag,
  User,
  X,
} from 'lucide-react'
import Link from 'next/link'
import { closeOnLink } from '@/utilities/closeOnLink'
import React, { useRef, useState } from 'react'

import { cmsLinkHref } from '@/components/Link'
import { useWishlist } from '@/components/Wishlist'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet'
import type { MenuThumb } from '@/lib/menuThumbs.server'
import type { Header } from '@/payload-types'
import { useAuth } from '@/providers/Auth'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'

import type { MenuHelp } from './MobileMenu'

interface Props {
  menu: Header['navItems']
  /** Pictures for the menu links (lib/menuThumbs.server); none when «Широке меню з фото» is off. */
  thumbs?: Record<string, MenuThumb>
  /** The shop's logo (the header's own). */
  logo?: React.ReactNode
  /** Contacts for the «Допомога» block (Footer global). */
  help?: MenuHelp
  isOpen: boolean
  setIsOpen: (open: boolean) => void
  /** Closed: focus goes back to the ☰ button (it lives outside the sheet, so Radix doesn't know it) */
  returnFocus?: () => void
}

type Item = NonNullable<Header['navItems']>[number]

const pathOf = (href: string) => href.split('?')[0]

// A section without a picture gets an icon by its name (brands, blog, sales, sets), else a sparkle
function iconFor(label: string) {
  const l = label.toLowerCase()
  if (l.includes('бренд')) return Tag
  if (l.includes('блог') || l.includes('статт')) return BookOpen
  if (l.includes('акці') || l.includes('знижк') || l.includes('розпрод')) return Percent
  if (l.includes('набор') || l.includes('подар')) return Gift
  return Sparkles
}

function Round({ thumb, label }: { thumb?: MenuThumb; label: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-full text-base font-semibold text-primary',
        thumb?.contain ? 'border bg-white' : 'bg-secondary',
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

export function MobileMenuPanel({
  menu,
  thumbs = {},
  logo,
  help,
  isOpen,
  setIsOpen,
  returnFocus,
}: Props) {
  const { user } = useAuth()
  const saved = useWishlist().length
  // The section shown in the second panel; `section` stays set while it slides back out
  const [section, setSection] = useState<Item | null>(null)
  const [drilled, setDrilled] = useState(false)
  const backRef = useRef<HTMLButtonElement>(null)
  const rowRefs = useRef<Record<string, HTMLButtonElement | null>>({})

  // Closed (a page change, a resize): the next opening starts on the main panel
  const [wasOpen, setWasOpen] = useState(isOpen)
  if (wasOpen !== isOpen) {
    setWasOpen(isOpen)
    if (!isOpen) setDrilled(false)
  }

  const open = (item: Item) => {
    setSection(item)
    setDrilled(true)
    requestAnimationFrame(() => backRef.current?.focus({ preventScroll: true }))
  }
  const back = () => {
    setDrilled(false)
    const id = section?.id
    if (id) requestAnimationFrame(() => rowRefs.current[id]?.focus({ preventScroll: true }))
  }

  const openSearch = () => {
    setIsOpen(false)
    // after the sheet's close animation has started, so the two dialogs don't fight over the focus
    setTimeout(() => window.dispatchEvent(new Event('search:open')), 150)
  }

  const rowClass =
    'flex min-h-14 w-full items-center gap-3.5 rounded-(--radius) px-2 text-left text-[16px] font-semibold text-heading transition-colors active:bg-muted'

  const sectionHref = section ? cmsLinkHref(section.link) || '#' : '#'
  const promo = section?.promo?.[0]
  const promoImage =
    promo && typeof promo.image === 'object' && promo.image?.url ? promo.image.url : null
  const tel = help?.phone ? `tel:${help.phone.replace(/[^\d+]/g, '')}` : null

  return (
    <Sheet
      onOpenChange={(v) => {
        setIsOpen(v)
        if (!v) setDrilled(false)
      }}
      open={isOpen}
    >
      <SheetContent
        onCloseAutoFocus={(e) => {
          if (!returnFocus) return
          e.preventDefault()
          returnFocus()
        }}
        // A link inside closes the menu — also one to the page already open (utilities/closeOnLink)
        onClickCapture={closeOnLink(() => {
          setIsOpen(false)
          setDrilled(false)
        })}
        side="left"
        className="w-[90vw] max-w-100 gap-0 overflow-hidden bg-background p-0 [&>button:last-child]:hidden"
      >
        <SheetTitle className="sr-only">Меню</SheetTitle>
        <SheetDescription className="sr-only">
          Розділи магазину, пошук, особистий кабінет і контакти
        </SheetDescription>

        <div
          className={cn(
            'flex h-full w-[200%] transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] motion-reduce:transition-none',
            drilled && '-translate-x-1/2',
          )}
        >
          {/* Main panel */}
          <div
            className="flex h-full w-1/2 flex-col overflow-y-auto overscroll-contain"
            inert={drilled}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 bg-background px-5 pt-3 pb-2">
              <Link
                aria-label="На головну"
                className="block max-w-40 [&_img]:h-8 [&_img]:w-auto"
                href="/"
                onClick={() => setIsOpen(false)}
              >
                {logo}
              </Link>
              <SheetClose className="grid size-10 place-items-center rounded-full bg-muted text-heading transition-colors hover:bg-secondary">
                <X aria-hidden className="size-5" strokeWidth={1.75} />
                <span className="sr-only">Закрити меню</span>
              </SheetClose>
            </div>

            <div className="px-5 pt-2">
              <button
                className="flex h-12 w-full items-center gap-3 rounded-full bg-muted px-4 text-left text-[15px] text-muted-foreground transition-colors active:bg-secondary"
                onClick={openSearch}
                type="button"
              >
                <Search aria-hidden className="size-4.5 text-heading" strokeWidth={1.75} />
                Знайти продукт
              </button>
            </div>

            <nav aria-label="Розділи" className="px-3 pt-4">
              <ul className="grid gap-0.5">
                {(menu ?? []).map((item, i) => {
                  const id = item.id ?? String(i)
                  const href = cmsLinkHref(item.link) || '#'
                  const thumb = thumbs[pathOf(href)]
                  const label = item.link.label
                  if (!item.children?.length) {
                    return (
                      <li key={id}>
                        <Link className={rowClass} href={href}>
                          <Round label={label} thumb={thumb} />
                          <span className="flex-1">{label}</span>
                        </Link>
                      </li>
                    )
                  }
                  return (
                    <li key={id}>
                      <button
                        aria-haspopup="true"
                        className={rowClass}
                        onClick={() => open(item)}
                        ref={(el) => {
                          rowRefs.current[id] = el
                        }}
                        type="button"
                      >
                        <Round label={label} thumb={thumb} />
                        <span className="flex-1">{label}</span>
                        <ChevronRight
                          aria-hidden
                          className="size-5 text-muted-foreground"
                          strokeWidth={1.75}
                        />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </nav>

            {/* The cabinet */}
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
                      <span className="block truncate text-xs text-muted-foreground">
                        {user.email}
                      </span>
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
                          className="flex h-12 items-center gap-2.5 rounded-(--radius) bg-card px-3 text-sm font-medium text-heading transition-colors active:bg-muted"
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
                      className="flex h-11 items-center justify-center rounded-(--radius) bg-primary text-sm font-semibold text-primary-foreground"
                      href="/login"
                    >
                      Увійти
                    </Link>
                    <Link
                      className="flex h-11 items-center justify-center rounded-(--radius) border border-heading/15 bg-card text-sm font-semibold text-heading"
                      href="/create-account"
                    >
                      Реєстрація
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Help */}
            {(tel || help?.telegram || help?.viber) && (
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
                {(help?.telegram || help?.viber) && (
                  <div className="mt-4 grid grid-cols-2 gap-2">
                    {help?.telegram && (
                      <a
                        className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#229ed9] text-sm font-semibold text-white"
                        href={help.telegram}
                        rel="noopener"
                        target="_blank"
                      >
                        <Send aria-hidden className="size-4" /> Telegram
                      </a>
                    )}
                    {help?.viber && (
                      <a
                        className="flex h-11 items-center justify-center gap-2 rounded-full bg-[#7360f2] text-sm font-semibold text-white"
                        href={help.viber}
                      >
                        <Phone aria-hidden className="size-4" /> Viber
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Section panel */}
          <div
            className="flex h-full w-1/2 flex-col overflow-y-auto overscroll-contain"
            inert={!drilled}
          >
            <div className="sticky top-0 z-10 flex items-center gap-2 bg-background px-3 pt-3 pb-2">
              <button
                className="flex h-10 items-center gap-1 rounded-full pr-3 pl-1.5 text-sm font-medium text-heading transition-colors hover:bg-muted"
                onClick={back}
                ref={backRef}
                type="button"
              >
                <ChevronLeft aria-hidden className="size-5" strokeWidth={1.75} />
                Назад
              </button>
              <SheetClose className="ml-auto grid size-10 place-items-center rounded-full bg-muted text-heading transition-colors hover:bg-secondary">
                <X aria-hidden className="size-5" strokeWidth={1.75} />
                <span className="sr-only">Закрити меню</span>
              </SheetClose>
            </div>
            {section && (
              <div className="px-5 pt-2 pb-8">
                <h2 className="font-heading text-[26px] leading-tight font-bold text-heading">
                  {section.link.label}
                </h2>
                <Link
                  className="mt-4 flex h-12 items-center justify-between rounded-(--radius) border border-heading/15 px-4 text-sm font-semibold text-heading transition-colors active:bg-muted"
                  href={sectionHref}
                >
                  Усе в розділі «{section.link.label}»
                  <ArrowRight aria-hidden className="size-4" />
                </Link>
                <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-4">
                  {(section.children ?? []).map((child, j) => {
                    const href = cmsLinkHref(child.link) || '#'
                    const thumb = thumbs[pathOf(href)]
                    return (
                      <li key={child.id ?? j}>
                        <Link className="group block" href={href}>
                          <span
                            className={cn(
                              'relative block aspect-4/3 overflow-hidden rounded-(--radius)',
                              thumb?.contain ? 'border bg-white' : 'bg-secondary',
                            )}
                          >
                            {thumb && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                alt=""
                                className={cn(
                                  'absolute inset-0 size-full',
                                  thumb.contain ? 'object-contain p-4' : 'object-cover',
                                )}
                                decoding="async"
                                loading="lazy"
                                src={sizedImage(thumb.src, 384)}
                              />
                            )}
                          </span>
                          <span className="mt-1.5 block text-sm leading-snug font-medium text-heading">
                            {child.link.label}
                          </span>
                        </Link>
                      </li>
                    )
                  })}
                </ul>
                {promo && (
                  <Link
                    className="relative mt-5 block overflow-hidden rounded-[calc(var(--radius)*1.4)] bg-secondary"
                    href={promo.url || '#'}
                  >
                    {promoImage && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        alt=""
                        className="aspect-[16/9] w-full object-cover"
                        decoding="async"
                        loading="lazy"
                        src={sizedImage(promoImage, 828)}
                      />
                    )}
                    <span className="block p-4">
                      <span className="text-xs font-semibold tracking-[0.08em] text-primary uppercase">
                        {promo.eyebrow || 'Хіт'}
                      </span>
                      <span className="mt-1 block text-[15px] leading-snug font-semibold text-heading">
                        {promo.title}
                      </span>
                    </span>
                  </Link>
                )}
              </div>
            )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
