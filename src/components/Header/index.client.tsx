// Storefront header (client): announcement bar, the main row (on phones: menu and search icons | logo | cabinet and
// cart; on desktop: logo | search field | «Обране», cabinet — ./HeaderAccount — and the cart button) and the desktop
// menu row with dropdowns. The main row and menu are a StickyHeader (hides on scroll down, back on scroll up); the
// announcement bar scrolls away. The running line of benefits is shown on the home page only. The checkout and
// thank-you pages get the short ./CheckoutHeader instead (logo, «Безпечне оформлення», phone).
// Data: the Header global; the phone from the Footer global (./index). Uses lucide for the phone icons' placeholders.
'use client'

import { MenuIcon, SearchIcon, type LucideIcon } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import React, { Suspense } from 'react'

import { Cart } from '@/components/Cart'
import { OpenCartButton } from '@/components/Cart/OpenCart'

import { CompactCart } from './CompactCart'
import { Search } from '@/components/Search'
import type { Header, Media } from '@/payload-types'

import { AnnouncementBar } from '@/themes/active/AnnouncementBar'
import { CheckoutHeader } from './CheckoutHeader'
import { HeaderAccount } from './HeaderAccount'
import { DesktopNav } from './DesktopNav'
import { EtsyLink } from './EtsyLink'
import { Marquee } from './Marquee'
import { MobileMenu, type MenuHelp } from './MobileMenu'
import { StickyHeader } from './StickyHeader'
import type { MenuThumb } from '@/lib/menuThumbs.server'

type Props = {
  header: Header
  /** The shop's phone (Footer global → contacts), shown in the checkout's short header. */
  phone?: string
  siteName: string
  /** Mega menu pictures by link path (lib/menuThumbs.server); empty when «Широке меню з фото» is off. */
  thumbs?: Record<string, MenuThumb>
  /** Contacts for the phone menu's «Допомога». */
  help?: MenuHelp
}

function Logo({ logo, siteName }: { logo: Header['logo']; siteName: string }) {
  const media = logo && typeof logo === 'object' ? (logo as Media) : null
  if (media?.url && media.width && media.height) {
    // Shown 40 px high at most: width / height at that size, so the 1x / 2x copies are ~150 / 300 px wide instead of
    // the upload's own width (640 / 828), and eager without priority — a preload would compete with the hero photo
    const height = 40
    const width = Math.round((media.width / media.height) * height)
    return (
      <Image
        alt={media.alt || siteName}
        className="h-9 w-auto md:h-10"
        height={height}
        loading="eager"
        src={media.url}
        width={width}
      />
    )
  }
  return <span className="font-heading text-2xl font-bold text-heading">{siteName}</span>
}

// The ☰ / search icon as the server draws it: both buttons read the address (useSearchParams), so a cached page
// renders their Suspense fallback first — the same icon, not an empty square, so nothing blinks on hydration
// (data-early: a press on it is replayed by the real button, utilities/earlyPress)
function IconSlot({ icon: Icon, size, early }: { icon: LucideIcon; size: string; early: string }) {
  return (
    <div aria-hidden className="grid size-11 place-items-center text-heading" data-early={early}>
      <Icon className={size} strokeWidth={1.75} />
    </div>
  )
}

export function HeaderClient({ header, help, phone, siteName, thumbs = {} }: Props) {
  const path = usePathname()
  if (path === '/checkout' || path.startsWith('/checkout/')) {
    return (
      <CheckoutHeader
        logo={<Logo logo={header.logo} siteName={siteName} />}
        phone={phone}
        siteName={siteName}
      />
    )
  }
  const menu = header.navItems ?? []
  const terms = (header.searchTerms ?? []).map((t) => t.term)

  return (
    <>
      <AnnouncementBar items={header.announcements ?? []} />

      <StickyHeader>
        <div data-section="header">
          <div className="header-row container grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-2.5 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-8 md:py-4">
            <div className="header-start flex items-center gap-2">
              <div className="md:hidden">
                <Suspense fallback={<IconSlot early="menu" icon={MenuIcon} size="size-6" />}>
                  <MobileMenu
                    help={help}
                    logo={<Logo logo={header.logo} siteName={siteName} />}
                    menu={menu}
                    thumbs={thumbs}
                  />
                </Suspense>
              </div>
              <div className="md:hidden">
                <Suspense fallback={<IconSlot early="search" icon={SearchIcon} size="size-5" />}>
                  <Search mode="sheet" terms={terms} thumbs={thumbs} trigger="icon" />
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

            <Suspense fallback={<div className="header-search hidden h-11 md:block" />}>
              <Search
                className="header-search mx-auto hidden max-w-2xl md:block"
                mode="dropdown"
                terms={terms}
              />
            </Suspense>

            <div className="header-end flex items-center justify-end gap-1 md:gap-1.5">
              <HeaderAccount />
              <Suspense fallback={<OpenCartButton />}>
                <Cart />
              </Suspense>
            </div>
          </div>

          <Suspense fallback={<div className="hidden h-12 border-b md:block" />}>
            <DesktopNav
              end={
                // Only while compact (scrolled down, the logo row slid away): the cart stays at hand. Until then
                // the same place holds the Etsy link, when the shop has one
                <div className="grid items-center justify-items-end *:col-start-1 *:row-start-1">
                  {help?.etsy && (
                    <EtsyLink
                      className="group-data-compact/header:invisible max-lg:hidden"
                      href={help.etsy}
                    />
                  )}
                  <div className="pointer-events-none opacity-0 transition-opacity duration-200 group-data-compact/header:pointer-events-auto group-data-compact/header:opacity-100">
                    <CompactCart />
                  </div>
                </div>
              }
              items={menu}
              mega={header.megaPhotos !== false}
              thumbs={thumbs}
            />
          </Suspense>
        </div>
      </StickyHeader>
      {path === '/' && <Marquee items={header.marquee ?? []} />}
    </>
  )
}
