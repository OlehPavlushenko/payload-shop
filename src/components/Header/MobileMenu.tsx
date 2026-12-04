// Mobile menu: slide-out sheet with the Header global menu (items with children open as an accordion, sub-links
// with small pictures when the mega menu's photos are on — ./MenuThumb)
// and account links (login/register, or orders/addresses/settings/logout). Uses ui/sheet and the Auth provider.
'use client'

import { ChevronDown, MenuIcon } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import React, { useEffect, useState } from 'react'

import { cmsLinkHref } from '@/components/Link'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import type { MenuThumb } from '@/lib/menuThumbs.server'
import type { Header } from '@/payload-types'
import { useAuth } from '@/providers/Auth'
import { cn } from '@/utilities/cn'

import { Thumb } from './MenuThumb'

interface Props {
  menu: Header['navItems']
  /** Pictures for the dropdown links (lib/menuThumbs.server); none when «Широке меню з фото» is off. */
  thumbs?: Record<string, MenuThumb>
}

export function MobileMenu({ menu, thumbs = {} }: Props) {
  const hasThumbs = Object.keys(thumbs).length > 0
  const { user } = useAuth()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isOpen, setIsOpen] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 768) setIsOpen(false)
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  // Another page (or the same page with other parameters): the menu closes (adjusted while rendering)
  const address = `${pathname}?${searchParams.toString()}`
  const [shownOn, setShownOn] = useState(address)
  if (shownOn !== address) {
    setShownOn(address)
    setIsOpen(false)
  }

  const linkClass = 'flex min-h-12 items-center text-base font-semibold text-heading'

  return (
    <Sheet onOpenChange={setIsOpen} open={isOpen}>
      <SheetTrigger
        aria-label="Меню"
        className="flex size-11 items-center justify-center rounded-[var(--radius)] text-heading transition-colors hover:bg-muted"
      >
        <MenuIcon className="size-6" strokeWidth={1.75} />
      </SheetTrigger>

      <SheetContent side="left" className="w-[88vw] max-w-sm gap-0 overflow-y-auto bg-background px-5">
        <SheetHeader className="px-0 pt-5 pb-2">
          <SheetTitle className="text-lg">Меню</SheetTitle>
          <SheetDescription className="sr-only">Розділи магазину та особистий кабінет</SheetDescription>
        </SheetHeader>

        <ul className="divide-y border-y">
          {(menu ?? []).map((item, i) => {
            const id = item.id ?? String(i)
            const href = cmsLinkHref(item.link) || '#'
            const children = item.children ?? []
            const open = expanded === id
            if (!children.length) {
              return (
                <li key={id}>
                  <Link className={linkClass} href={href}>
                    {item.link.label}
                  </Link>
                </li>
              )
            }
            return (
              <li key={id}>
                <button
                  type="button"
                  aria-expanded={open}
                  className={cn(linkClass, 'w-full justify-between')}
                  onClick={() => setExpanded(open ? null : id)}
                >
                  {item.link.label}
                  <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} />
                </button>
                <div className={cn('grid transition-[grid-template-rows] duration-200', open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]')}>
                  <ul className="overflow-hidden">
                    <li>
                      <Link className="flex min-h-10 items-center pl-3 text-sm text-primary" href={href}>
                        Усе в розділі «{item.link.label}»
                      </Link>
                    </li>
                    {children.map((child, j) => {
                      const childHref = cmsLinkHref(child.link) || '#'
                      const thumb = thumbs[childHref.split('?')[0]]
                      return (
                        <li key={child.id ?? j}>
                          <Link className="flex min-h-11 items-center gap-3 pl-3 text-sm text-foreground" href={childHref}>
                            {hasThumbs && <Thumb size={32} thumb={thumb} />}
                            {child.link.label}
                          </Link>
                        </li>
                      )
                    })}
                    {/* The item's promo tile (Header global) as the last row */}
                    {item.promo?.[0] && (
                      <li>
                        <Link className="flex min-h-11 items-center gap-3 pl-3 text-sm text-heading" href={item.promo[0].url || '#'}>
                          <Thumb
                            size={32}
                            thumb={
                              typeof item.promo[0].image === 'object' && item.promo[0].image?.url ? { src: item.promo[0].image.url, contain: false } : undefined
                            }
                          />
                          <span>
                            <span className="font-semibold text-primary">{item.promo[0].eyebrow || 'Хіт'}:</span> {item.promo[0].title}
                          </span>
                        </Link>
                      </li>
                    )}
                    <li className="h-2" />
                  </ul>
                </div>
              </li>
            )
          })}
        </ul>

        <div className="mt-6 pb-8">
          <p className="mb-3 text-sm font-semibold text-muted-foreground">Мій кабінет</p>
          {user ? (
            <ul className="flex flex-col gap-1">
              <li>
                <Link className="flex min-h-10 items-center" href="/orders">
                  Замовлення
                </Link>
              </li>
              <li>
                <Link className="flex min-h-10 items-center" href="/account/addresses">
                  Адреси
                </Link>
              </li>
              <li>
                <Link className="flex min-h-10 items-center" href="/account">
                  Налаштування кабінету
                </Link>
              </li>
              <li className="mt-4">
                <Button asChild className="w-full" variant="outline">
                  <Link href="/logout">Вийти</Link>
                </Button>
              </li>
            </ul>
          ) : (
            <div className="flex flex-col gap-2">
              <Button asChild className="w-full">
                <Link href="/login">Увійти</Link>
              </Button>
              <Button asChild className="w-full" variant="outline">
                <Link href="/create-account">Створити акаунт</Link>
              </Button>
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}
