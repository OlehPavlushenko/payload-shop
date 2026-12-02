// Desktop menu row: Header global nav items; an item with children opens a dropdown card on hover or
// keyboard focus (CSS group-hover/focus-within). A click on a link closes it (the focus is dropped and the card
// stays hidden until the pointer leaves), so it doesn't hang open on the next page. Active item underlined in green.
// Uses CMSLink/cmsLinkHref for URLs and next/navigation for the current path.
'use client'

import { ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import React, { useState } from 'react'

import { cmsLinkHref } from '@/components/Link'
import type { Header } from '@/payload-types'
import { cn } from '@/utilities/cn'

type Props = { items: NonNullable<Header['navItems']> }

function isActive(href: string | null | undefined, pathname: string, query: string) {
  // The home page and the bare catalogue link (/shop) are entry points, not sections: never highlighted.
  if (!href || href === '/' || href === '/shop') return false
  const [path, search] = href.split('?')
  if (search) return pathname === path && query.includes(search)
  return pathname === path || pathname.startsWith(`${path}/`)
}

export function DesktopNav({ items }: Props) {
  const pathname = usePathname()
  const query = useSearchParams().toString()
  // The item whose dropdown was just used: hidden until the pointer leaves it
  const [closed, setClosed] = useState<number | null>(null)
  const close = (i: number) => (e: React.MouseEvent<HTMLElement>) => {
    setClosed(i)
    e.currentTarget.blur()
  }

  if (!items.length) return null

  return (
    <nav aria-label="Головне меню" className="hidden border-y bg-muted/60 md:block">
      <ul className="container flex h-12 items-center gap-7">
        {items.map((item, i) => {
          const href = cmsLinkHref(item.link)
          const children = item.children ?? []
          const active =
            isActive(href, pathname, query) ||
            children.some((c) => isActive(cmsLinkHref(c.link), pathname, query))
          return (
            <li key={item.id ?? i} className="group relative h-full" onMouseLeave={() => setClosed((c) => (c === i ? null : c))}>
              <Link
                href={href || '#'}
                onClick={close(i)}
                className={cn(
                  'flex h-full items-center gap-1 border-b-2 border-transparent pt-0.5 text-[15px] font-semibold text-heading transition-colors hover:text-primary',
                  active && 'border-primary text-primary',
                )}
                {...(item.link.newTab ? { rel: 'noopener noreferrer', target: '_blank' } : {})}
              >
                {item.link.label}
                {children.length > 0 && (
                  <ChevronDown className="size-3.5 opacity-60 transition-transform group-hover:rotate-180 group-focus-within:rotate-180" />
                )}
              </Link>
              {children.length > 0 && (
                <div
                  className={cn(
                    'invisible absolute top-full left-0 z-30 pt-2 opacity-0 transition-[opacity,visibility] duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100',
                    closed === i && 'group-hover:invisible group-hover:opacity-0',
                  )}
                >
                  <ul className="min-w-56 rounded-[var(--radius)] border bg-card p-2 shadow-lg">
                    {children.map((child, j) => {
                      const childHref = cmsLinkHref(child.link)
                      return (
                        <li key={child.id ?? j}>
                          <Link
                            href={childHref || '#'}
                            onClick={close(i)}
                            className={cn(
                              'block rounded-md px-3 py-2 text-sm text-foreground transition-colors hover:bg-secondary hover:text-heading',
                              isActive(childHref, pathname, query) && 'bg-secondary text-heading',
                            )}
                          >
                            {child.link.label}
                          </Link>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
