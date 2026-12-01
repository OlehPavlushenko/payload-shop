// Storefront header (client): announcement bar, the main row (menu button on phones, logo, search,
// account link, cart button), the desktop menu row with dropdowns and the running line of benefits.
// On phones the search moves to its own row under the logo. Data: the Header global.
'use client'

import { UserRound } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React, { Suspense } from 'react'

import { Cart } from '@/components/Cart'
import { OpenCartButton } from '@/components/Cart/OpenCart'
import { Search } from '@/components/Search'
import type { Header, Media } from '@/payload-types'

import { AnnouncementBar } from './AnnouncementBar'
import { DesktopNav } from './DesktopNav'
import { Marquee } from './Marquee'
import { MobileMenu } from './MobileMenu'

type Props = {
  header: Header
  siteName: string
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

export function HeaderClient({ header, siteName }: Props) {
  const menu = header.navItems ?? []
  const terms = (header.searchTerms ?? []).map((t) => t.term)

  return (
    <header className="relative z-20">
      <AnnouncementBar items={header.announcements ?? []} />

      <div className="container grid grid-cols-[auto_1fr_auto] items-center gap-3 py-3 md:grid-cols-[auto_minmax(0,1fr)_auto] md:gap-8 md:py-4">
        <div className="flex items-center gap-2">
          <div className="md:hidden">
            <Suspense fallback={<div className="size-11" />}>
              <MobileMenu menu={menu} />
            </Suspense>
          </div>
          <Link aria-label={`${siteName} — на головну`} className="hidden shrink-0 md:block" href="/">
            <Logo logo={header.logo} siteName={siteName} />
          </Link>
        </div>

        <Link aria-label={`${siteName} — на головну`} className="justify-self-center md:hidden" href="/">
          <Logo logo={header.logo} siteName={siteName} />
        </Link>

        <Suspense fallback={<div className="hidden h-11 md:block" />}>
          <Search className="mx-auto hidden max-w-2xl md:block" terms={terms} />
        </Suspense>

        <div className="flex items-center justify-end gap-2">
          <Link
            aria-label="Особистий кабінет"
            className="hidden size-11 items-center justify-center rounded-[var(--radius)] text-heading transition-colors hover:bg-muted sm:flex"
            href="/account"
          >
            <UserRound className="size-5" strokeWidth={1.75} />
          </Link>
          <Suspense fallback={<OpenCartButton />}>
            <Cart />
          </Suspense>
        </div>
      </div>

      <div className="container pb-3 md:hidden">
        <Suspense fallback={<div className="h-11" />}>
          <Search terms={terms} />
        </Suspense>
      </div>

      <Suspense fallback={<div className="hidden h-12 border-y md:block" />}>
        <DesktopNav items={menu} />
      </Suspense>
      <Marquee items={header.marquee ?? []} />
    </header>
  )
}
