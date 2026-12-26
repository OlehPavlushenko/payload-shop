// Desktop menu row: Header global nav items; an item with children opens a dropdown on hover or keyboard focus
// (CSS group-hover/focus-within). With «Широке меню з фото» each item's dropdown has its look (menuStyle):
// - wide: a panel the width of the page — «Усе в розділі», sub-categories as tiles with pictures (./MenuThumb,
//   lib/menuThumbs.server) and the promo tile on the right; for sections with many sub-categories;
// - compact: a card under the item — the pictures in one or two columns, the promo tile beside; for a few;
// - logos: a card under the item with brand logos as tiles; for brands;
// - list: a small text list (also when photos are off);
// - auto: brands (all pictures are logos) → logos, up to 5 sub-items → compact, more → wide. A click on a link closes it (the focus is
// dropped and the panel stays hidden until the pointer leaves), so it doesn't hang open on the next page. Active
// item underlined in green; the gift certificate (/gift-card) has a gift icon and the sale colour. Eight items sit closer on a tablet, and under 900 px the certificate is its icon alone. Panels near the right end move left to stay on screen (keepInView). `end`: something at the row's right end (the compact header's cart). Uses cmsLinkHref for URLs and next/navigation for the current path.
'use client'

import { ArrowRight, ChevronDown, Gift } from 'lucide-react'
import Link from 'next/link'
import { usePathname, useSearchParams } from 'next/navigation'
import React, { useState } from 'react'

import { cmsLinkHref } from '@/components/Link'
import type { MenuThumb } from '@/lib/menuThumbs.server'
import type { Header, Media } from '@/payload-types'
import { cn } from '@/utilities/cn'
import { sizedImage } from '@/utilities/sizedImage'

import { Thumb } from './MenuThumb'

type Props = {
  items: NonNullable<Header['navItems']>
  mega?: boolean
  thumbs?: Record<string, MenuThumb>
  end?: React.ReactNode
}

function isActive(href: string | null | undefined, pathname: string, query: string) {
  // The home page and the bare catalogue link (/shop) are entry points, not sections: never highlighted.
  if (!href || href === '/' || href === '/shop') return false
  const [path, search] = href.split('?')
  if (search) return pathname === path && query.includes(search)
  return pathname === path || pathname.startsWith(`${path}/`)
}

export function DesktopNav({ items, mega = false, thumbs = {}, end }: Props) {
  const pathname = usePathname()
  const query = useSearchParams().toString()
  // The item whose dropdown was just used: hidden until the pointer leaves it
  const [closed, setClosed] = useState<number | null>(null)
  const close = (i: number) => (e: React.MouseEvent<HTMLElement>) => {
    setClosed(i)
    e.currentTarget.blur()
  }

  // A dropdown under an item near the right end would run past the screen: when it opens it moves left just
  // enough to stay 16px inside the menu row (the row clips sideways, so a hidden panel never widens the page)
  const keepInView = (e: React.SyntheticEvent<HTMLElement>) => {
    const panel = e.currentTarget.querySelector<HTMLElement>('[data-menu-panel]')
    const row = e.currentTarget.closest('nav')
    if (!panel || !row) return
    panel.style.translate = ''
    const box = panel.getBoundingClientRect()
    const limit = row.getBoundingClientRect().right - 16
    const shift = Math.min(box.right - limit, box.left - 16)
    if (shift > 0) panel.style.translate = `${-Math.round(shift)}px 0`
  }

  if (!items.length) return null

  // The full menu (8 items) doesn't fit a tablet with the usual gaps
  const crowded = items.length > 7
  return (
    <nav aria-label="Головне меню" className="relative hidden border-b overflow-x-clip md:block">
      <ul
        className={cn(
          'header-nav container flex h-12 items-center',
          crowded
            ? 'gap-2 min-[900px]:gap-3 lg:gap-4 xl:gap-8'
            : 'gap-4 min-[900px]:gap-5 lg:gap-8',
        )}
      >
        {items.map((item, i) => {
          const href = cmsLinkHref(item.link)
          const children = item.children ?? []
          const active =
            isActive(href, pathname, query) ||
            children.some((c) => isActive(cmsLinkHref(c.link), pathname, query))
          const promo = item.promo?.[0]
          const promoImage =
            promo?.image && typeof promo.image === 'object' ? (promo.image as Media) : null
          const thumbOf = (c: (typeof children)[number]) =>
            thumbs[(cmsLinkHref(c.link) || '').split('?')[0]]
          const pictured = children.filter((c) => thumbOf(c))
          // The dropdown's look: the admin's choice, or by what's in it
          const chosen = (item as { menuStyle?: string | null }).menuStyle ?? 'auto'
          const style: 'wide' | 'compact' | 'logos' | 'list' =
            !mega || !children.length
              ? 'list'
              : chosen !== 'auto'
                ? (chosen as 'wide' | 'compact' | 'logos' | 'list')
                : !pictured.length && !promo
                  ? 'list'
                  : pictured.length === children.length &&
                      children.every((c) => thumbOf(c)?.contain)
                    ? 'logos'
                    : children.length <= 5
                      ? 'compact'
                      : 'wide'
          const panel = cn(
            'invisible absolute top-full z-30 opacity-0 transition-[opacity,visibility] duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100',
            closed === i && 'group-hover:invisible group-hover:opacity-0',
          )
          // The gift certificate stands out by its colour and icon: the row already has buttons (Etsy, the cart)
          const gift = href === '/gift-card'
          const allLink = (
            <Link
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
              href={href || '#'}
              onClick={close(i)}
            >
              Усе в розділі «{item.link.label}» <ArrowRight aria-hidden className="size-3.5" />
            </Link>
          )
          const promoTile = (cls: string) =>
            promo && (
              <Link
                className={cn(
                  'group/promo relative block overflow-hidden rounded-lg bg-muted',
                  cls,
                )}
                href={promo.url || '#'}
                onClick={close(i)}
              >
                {promoImage?.url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    alt=""
                    className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover/promo:scale-105"
                    // Lazy: a phone (the row is display: none) skips it; a desktop loads it before the panel opens
                    loading="lazy"
                    src={sizedImage(promoImage.url, 640)}
                  />
                )}
                <span
                  aria-hidden
                  className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 via-45% to-black/5"
                />
                <span className="absolute inset-x-0 bottom-0 grid gap-1 p-4 text-white">
                  {promo.eyebrow && (
                    <span className="text-xs font-semibold tracking-[0.06em] uppercase opacity-90">
                      {promo.eyebrow}
                    </span>
                  )}
                  <span className="text-base leading-tight font-semibold">{promo.title}</span>
                  <span className="mt-1 inline-flex items-center gap-1 text-sm font-medium">
                    {promo.buttonLabel || 'Дивитися'}{' '}
                    <ArrowRight aria-hidden className="size-3.5" />
                  </span>
                </span>
              </Link>
            )
          const row = (child: (typeof children)[number], j: number, size: number) => {
            const childHref = cmsLinkHref(child.link)
            return (
              <li key={child.id ?? j}>
                <Link
                  className={cn(
                    'flex items-center gap-3 rounded-lg p-2 text-sm font-medium text-heading transition-colors hover:bg-secondary',
                    isActive(childHref, pathname, query) && 'bg-secondary',
                  )}
                  href={childHref || '#'}
                  onClick={close(i)}
                >
                  <Thumb size={size} thumb={thumbOf(child)} />
                  <span className="leading-snug">{child.link.label}</span>
                </Link>
              </li>
            )
          }
          return (
            <li
              key={item.id ?? i}
              className={cn('group h-full', style !== 'wide' && 'relative')}
              onFocus={keepInView}
              onMouseEnter={keepInView}
              onMouseLeave={() => setClosed((c) => (c === i ? null : c))}
            >
              <Link
                href={href || '#'}
                onClick={close(i)}
                className={cn(
                  'flex h-full items-center gap-1 border-b-2 border-transparent pt-0.5 text-[15px] font-medium whitespace-nowrap text-heading transition-colors hover:text-primary',
                  crowded && 'max-lg:text-sm',
                  gift && 'gap-1.5 font-semibold text-sale hover:text-sale',
                  active && (gift ? 'border-sale' : 'border-primary text-primary'),
                )}
                {...(item.link.newTab ? { rel: 'noopener noreferrer', target: '_blank' } : {})}
              >
                {gift && <Gift aria-hidden className="size-4 shrink-0" />}
                <span className={cn(gift && crowded && 'max-[899px]:sr-only')}>
                  {item.link.label}
                </span>
                {children.length > 0 && (
                  <ChevronDown className="size-3.5 opacity-60 transition-transform group-hover:rotate-180 group-focus-within:rotate-180" />
                )}
              </Link>

              {style === 'wide' && (
                <div className={cn(panel, 'inset-x-0')}>
                  <div className="container pt-2">
                    <div
                      className={cn(
                        'grid gap-8 rounded-[calc(var(--radius)*1.4)] border bg-card p-6 shadow-xl',
                        promo && 'grid-cols-[minmax(0,1fr)_280px]',
                      )}
                    >
                      <div className="grid content-start gap-4">
                        {allLink}
                        <ul className="grid grid-cols-3 gap-2 xl:grid-cols-4">
                          {children.map((c, j) => row(c, j, 56))}
                        </ul>
                      </div>
                      {promoTile('min-h-56')}
                    </div>
                  </div>
                </div>
              )}

              {style === 'compact' && (
                <div className={cn(panel, '-left-4 pt-2')} data-menu-panel="">
                  <div className="flex gap-4 rounded-[calc(var(--radius)*1.2)] border bg-card p-4 shadow-xl">
                    <div className="grid content-start gap-3">
                      {allLink}
                      <ul
                        className={cn(
                          'grid gap-1',
                          children.length > 5 ? 'w-115 grid-cols-2' : 'w-64',
                        )}
                      >
                        {children.map((c, j) => row(c, j, 44))}
                      </ul>
                    </div>
                    {promoTile('w-52 shrink-0 min-h-52')}
                  </div>
                </div>
              )}

              {style === 'logos' && (
                <div className={cn(panel, '-left-4 pt-2')} data-menu-panel="">
                  <div className="grid w-[min(560px,90vw)] gap-3 rounded-[calc(var(--radius)*1.2)] border bg-card p-4 shadow-xl">
                    {allLink}
                    <ul className="grid grid-cols-3 gap-2">
                      {children.map((child, j) => {
                        const childHref = cmsLinkHref(child.link)
                        const t = thumbOf(child)
                        return (
                          <li key={child.id ?? j}>
                            <Link
                              className={cn(
                                'grid h-24 place-items-center gap-1 rounded-lg border bg-white px-3 py-2 text-center transition-[border-color,box-shadow] hover:border-primary/50 hover:shadow-[0_8px_20px_-14px_rgb(30_60_30/0.4)]',
                                isActive(childHref, pathname, query) && 'border-primary',
                              )}
                              href={childHref || '#'}
                              onClick={close(i)}
                              title={child.link.label}
                            >
                              {t ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  alt={child.link.label}
                                  className="h-11 w-full object-contain"
                                  loading="lazy"
                                  src={sizedImage(t.src, 256)}
                                />
                              ) : (
                                <span className="text-sm font-semibold text-heading">
                                  {child.link.label}
                                </span>
                              )}
                              <span className="text-[11px] text-muted-foreground">
                                {child.link.label}
                              </span>
                            </Link>
                          </li>
                        )
                      })}
                    </ul>
                  </div>
                </div>
              )}

              {style === 'list' && children.length > 0 && (
                <div className={cn(panel, 'left-0 pt-2')} data-menu-panel="">
                  <ul className="min-w-56 rounded-lg border bg-card p-2 shadow-lg">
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
        {end && <li className="header-nav-end ml-auto">{end}</li>}
      </ul>
    </nav>
  )
}
