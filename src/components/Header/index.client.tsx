// Storefront header (client): announcement bar, the main row (menu button on phones, logo, search, «Обране»
// and cabinet icons — ./HeaderAccount — and the cart button), the desktop menu row with dropdowns and the running line of benefits.
// On phones the search moves to its own row under the logo (it opens the search sheet; on desktop the field
// opens the search dropdown). The main row and menu are a StickyHeader (hides on scroll down, back on scroll
// up); the announcement bar and the running line scroll away with the page. The running line is left out on the
// cabinet, sign-in, cart and checkout pages (NO_MARQUEE): there it only distracts. Data: the Header global.
'use client'

import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { Suspense } from 'react'

import { Cart } from '@/components/Cart'
import { OpenCartButton } from '@/components/Cart/OpenCart'
import { Search } from '@/components/Search'
import type { Header, Media } from '@/payload-types'

import { AnnouncementBar } from './AnnouncementBar'
import { HeaderAccount } from './HeaderAccount'
import { DesktopNav } from './DesktopNav'
import { Marquee } from './Marquee'
import { MobileMenu } from './MobileMenu'
import { StickyHeader } from './StickyHeader'
import type { MenuThumb } from '@/lib/menuThumbs.server'

const NO_MARQUEE = ['/account', '/orders', '/login', '/create-account', '/forgot-password', '/reset-password', '/verify-email', '/find-order', '/checkout', '/cart']

type Props = {
  header: Header
  siteName: string
  /** Mega menu pictures by link path (lib/menuThumbs.server); empty when «Широке меню з фото» is off. */
  thumbs?: Record<string, MenuThumb>
}

function Logo({ logo, siteName }: { logo: Header['logo']; siteName: string }) {
  const media = logo && typeof logo === 'object' ? (logo as Media) : null
  if (media?.url && media.width && media.height) {
    return (
      <Image
        alt={media.alt || siteName}
        className="h-10 w-auto sm:h-12"
        height={media.height}
        priority
        src={media.url}
        width={media.width}
      />
    )
  }
  return <span className="font-heading text-2xl font-bold text-heading">{siteName}</span>
}

export function HeaderClient({ header, siteName, thumbs = {} }: Props) {
  const path = usePathname()
  const noMarquee = NO_MARQUEE.some((p) => path === p || path.startsWith(`${p}/`))
  const menu = header.navItems ?? []
  const terms = (header.searchTerms ?? []).map((t) => t.term)

  return (
    <>
      <AnnouncementBar items={header.announcements ?? []} />

      <StickyHeader>
        <div data-section="header">
          <div className="container grid grid-cols-[auto_1fr_auto] items-center gap-3 py-3 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-8">
            <div className="flex items-center gap-2">
              <div className="md:hidden">
                <Suspense fallback={<div className="size-11" />}>
                  <MobileMenu menu={menu} thumbs={thumbs} />
                </Suspense>
              </div>
              <Link
                aria-label={`${siteName} — на головну`}
                className="hidden shrink-0 md:block"
                href="/"
              >
                <Logo logo={header.logo} siteName={siteName} />
              </Link>
            </div>

            <Link
              aria-label={`${siteName} — на головну`}
              className="justify-self-center md:hidden"
              href="/"
            >
              <Logo logo={header.logo} siteName={siteName} />
            </Link>

            <Suspense fallback={<div className="hidden h-11 md:block" />}>
              <Search className="mx-auto hidden max-w-2xl md:block" mode="dropdown" terms={terms} />
            </Suspense>

            <div className="flex items-center justify-end gap-1 md:gap-1.5">
              <HeaderAccount />
              <Suspense fallback={<OpenCartButton />}>
                <Cart />
              </Suspense>
            </div>
          </div>

          <div className="container pb-3 md:hidden">
            <Suspense fallback={<div className="h-11" />}>
              <Search mode="sheet" terms={terms} />
            </Suspense>
          </div>

          <Suspense fallback={<div className="hidden h-12 border-y md:block" />}>
            <DesktopNav items={menu} mega={header.megaPhotos !== false} thumbs={thumbs} />
          </Suspense>
        </div>
      </StickyHeader>
      {!noMarquee && <Marquee items={header.marquee ?? []} />}
    </>
  )
}
