// Desktop menu row: Header global nav items; an item with children opens a dropdown on hover or keyboard focus
// (CSS group-hover/focus-within). With «Широке меню з фото» (and pictures or a promo tile) it is a wide panel the
// width of the page: «Усе в розділі», sub-categories as tiles with pictures (./MenuThumb, lib/menuThumbs.server)
// and the item's promo tile on the right; otherwise a small card list. A click on a link closes it (the focus is
// dropped and the panel stays hidden until the pointer leaves), so it doesn't hang open on the next page. Active
// item underlined in green. Uses cmsLinkHref for URLs and next/navigation for the current path.
'use client'

import { ArrowRight, ChevronDown } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import React, { useState } from 'react'

import { cmsLinkHref } from '@/components/Link'
import type { MenuThumb } from '@/lib/menuThumbs.server'
import type { Header, Media } from '@/payload-types'
import { cn } from '@/utilities/cn'

import { Thumb } from './MenuThumb'

type Props = { items: NonNullable<Header['navItems']>; mega?: boolean; thumbs?: Record<string, MenuThumb> }

function isActive(href: string | null | undefined, pathname: string, query: string) {
  // The home page and the bare catalogue link (/shop) are entry points, not sections: never highlighted.
  if (!href || href === '/' || href === '/shop') return false
  const [path, search] = href.split('?')
  if (search) return pathname === path && query.includes(search)
  return pathname === path || pathname.startsWith(`${path}/`)
}

export function DesktopNav({ items, mega = false, thumbs = {} }: Props) {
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
    <nav aria-label="Головне меню" className="relative hidden border-y bg-muted/60 md:block">
      <ul className="container flex h-12 items-center gap-7">
        {items.map((item, i) => {
          const href = cmsLinkHref(item.link)
          const children = item.children ?? []
          const active =
            isActive(href, pathname, query) ||
            children.some((c) => isActive(cmsLinkHref(c.link), pathname, query))
          const promo = item.promo?.[0]
          const promoImage = promo?.image && typeof promo.image === 'object' ? (promo.image as Media) : null
          // The wide panel: photos switched on and something to show in it
          const wide = mega && children.length > 0 && (!!promo || children.some((c) => thumbs[(cmsLinkHref(c.link) || '').split('?')[0]]))
          const panel = cn(
            'invisible absolute top-full z-30 opacity-0 transition-[opacity,visibility] duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100',
            closed === i && 'group-hover:invisible group-hover:opacity-0',
          )
          return (
            <li key={item.id ?? i} className={cn('group h-full', !wide && 'relative')} onMouseLeave={() => setClosed((c) => (c === i ? null : c))}>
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
              {wide && (
                <div className={cn(panel, 'inset-x-0')}>
                  <div className="container pt-2">
                    <div className={cn('grid gap-8 rounded-[calc(var(--radius)*1.4)] border bg-card p-6 shadow-xl', promo && 'grid-cols-[minmax(0,1fr)_280px]')}>
                      <div className="grid content-start gap-4">
                        <Link className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline" href={href || '#'} onClick={close(i)}>
                          Усе в розділі «{item.link.label}» <ArrowRight aria-hidden className="size-3.5" />
                        </Link>
                        <ul className="grid grid-cols-3 gap-2 xl:grid-cols-4">
                          {children.map((child, j) => {
                            const childHref = cmsLinkHref(child.link)
                            return (
                              <li key={child.id ?? j}>
                                <Link
                                  className={cn(
                                    'flex items-center gap-3 rounded-[var(--radius)] p-2 text-sm font-medium text-heading transition-colors hover:bg-secondary',
                                    isActive(childHref, pathname, query) && 'bg-secondary',
                                  )}
                                  href={childHref || '#'}
                                  onClick={close(i)}
                                >
                                  <Thumb size={56} thumb={thumbs[(childHref || '').split('?')[0]]} />
                                  <span className="leading-snug">{child.link.label}</span>
                                </Link>
                              </li>
                            )
                          })}
                        </ul>
                      </div>
                      {promo && (
                        <Link className="group/promo relative block min-h-56 overflow-hidden rounded-[var(--radius)] bg-muted" href={promo.url || '#'} onClick={close(i)}>
                          {promoImage?.url && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img alt="" className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover/promo:scale-105" loading="lazy" src={promoImage.url} />
                          )}
                          <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
                          <span className="absolute inset-x-0 bottom-0 grid gap-1 p-4 text-white">
                            {promo.eyebrow && <span className="text-xs font-semibold tracking-[0.06em] uppercase opacity-90">{promo.eyebrow}</span>}
                            <span className="text-lg leading-tight font-semibold">{promo.title}</span>
                            <span className="mt-1 inline-flex items-center gap-1 text-sm font-medium">
                              {promo.buttonLabel || 'Дивитися'} <ArrowRight aria-hidden className="size-3.5" />
                            </span>
                          </span>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              )}
              {children.length > 0 && !wide && (
                <div className={cn(panel, 'left-0 pt-2')}>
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
