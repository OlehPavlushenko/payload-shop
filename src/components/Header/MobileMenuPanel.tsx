// The phone menu's sheet (from the left, two panels), loaded on demand by ./MobileMenu (the ☰ button, which keeps
// whether it is open and closes it on a page change or at ≥768 px).
// - Main panel: the logo and a round close button (search is the header's magnifier, not repeated here); the
//   Header global's sections as rows with a round photo
//   (./MenuThumb pictures, an icon by the section's name when there is none) and a chevron (the gift certificate, /gift-card, in the sale colour); the cabinet as a
//   card (a guest: what an account gives + «Увійти» / «Реєстрація»; a buyer: greeting and tiles Замовлення ·
//   Обране (count) · Адреси · Профіль, «Вийти»); help at the bottom: the phone, working hours, Telegram / Viber.
// - A section with sub-items slides in its own panel (drill-down, like Dawn): «Назад», the section's name,
//   «Усе в розділі», the sub-categories as photo tiles in two columns (brand logos whole on white) and the
//   section's promo as a wide card.
// The hidden panel is inert; focus moves to «Назад» and back to the row.
// Uses ui/sheet, lucide icons; the row pictures, the cabinet card and the help block are ./MenuParts.
'use client'

import { ArrowRight, ChevronLeft, ChevronRight, X } from 'lucide-react'
import Link from 'next/link'
import { closeOnLink } from '@/utilities/closeOnLink'
import React, { useRef, useState } from 'react'

import { cmsLinkHref } from '@/components/Link'
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from '@/components/ui/sheet'
import type { MenuThumb } from '@/lib/menuThumbs.server'
import type { Header } from '@/payload-types'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'

import { MenuCabinet, MenuHelpBlock, Round } from './MenuParts'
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

export function MobileMenuPanel({
  menu,
  thumbs = {},
  logo,
  help,
  isOpen,
  setIsOpen,
  returnFocus,
}: Props) {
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

  const rowClass =
    'flex min-h-14 w-full items-center gap-3.5 rounded-lg px-2 text-left text-[16px] font-semibold text-heading transition-colors active:bg-muted'

  const sectionHref = section ? cmsLinkHref(section.link) || '#' : '#'
  const promo = section?.promo?.[0]
  const promoImage =
    promo && typeof promo.image === 'object' && promo.image?.url ? promo.image.url : null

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

            {/* No search field here: the header's magnifier is one tap away on every page (it was twice on screen) */}
            <nav aria-label="Розділи" className="px-3 pt-2">
              <ul className="grid gap-0.5">
                {(menu ?? []).map((item, i) => {
                  const id = item.id ?? String(i)
                  const href = cmsLinkHref(item.link) || '#'
                  const thumb = thumbs[pathOf(href)]
                  const label = item.link.label
                  const gift = href === '/gift-card'
                  if (!item.children?.length) {
                    return (
                      <li key={id}>
                        <Link className={cn(rowClass, gift && 'text-sale')} href={href}>
                          <Round accent={gift} label={label} thumb={gift ? undefined : thumb} />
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

            <MenuCabinet />

            <MenuHelpBlock help={help} />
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
                  className="mt-4 flex h-12 items-center justify-between rounded-lg border border-heading/15 px-4 text-sm font-semibold text-heading transition-colors active:bg-muted"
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
                              'relative block aspect-4/3 overflow-hidden rounded-lg',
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
