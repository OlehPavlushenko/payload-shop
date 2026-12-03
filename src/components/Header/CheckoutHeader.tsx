// The short header of the checkout and thank-you pages (no menu, search, announcement or running line — nothing to
// lead the buyer away): the logo (link home), «Безпечне оформлення» with a lock in the middle, the shop's phone (from
// the Footer global, if set) and «До кошика», which opens the cart drawer (components/Cart/cartDrawer; the drawer
// itself is mounted here with its own button hidden). Not sticky, so it resets --sticky-top for the checkout's
// sticky column. lucide icons.
'use client'

import { ArrowLeft, Lock, Phone } from 'lucide-react'
import Link from 'next/link'
import React, { Suspense, useEffect } from 'react'

import { Cart } from '@/components/Cart'
import { openCartDrawer } from '@/components/Cart/cartDrawer'

export function CheckoutHeader({ logo, phone, siteName }: { logo: React.ReactNode; phone?: string; siteName: string }) {
  useEffect(() => {
    document.documentElement.style.setProperty('--sticky-top', '24px')
  }, [])

  return (
    <header className="border-b bg-background" data-section="header">
      <div className="container flex h-16 items-center justify-between gap-3 sm:grid sm:grid-cols-[1fr_auto_1fr] md:h-[72px]">
        <Link aria-label={`${siteName} — на головну`} className="justify-self-start" href="/">
          {logo}
        </Link>

        <p className="flex items-center gap-1.5 text-sm font-semibold text-heading max-sm:sr-only">
          <Lock aria-hidden className="size-4 text-primary" strokeWidth={2} />
          Безпечне оформлення
        </p>

        <div className="flex items-center justify-end gap-1 sm:gap-2">
          {phone && (
            <a
              aria-label={`Подзвонити: ${phone}`}
              className="inline-flex h-11 items-center gap-2 rounded-[var(--radius)] px-2.5 text-sm font-semibold text-heading transition-colors hover:bg-muted hover:text-primary"
              href={`tel:${phone.replace(/[^\d+]/g, '')}`}
            >
              <Phone aria-hidden className="size-4" strokeWidth={1.75} />
              <span className="hidden lg:inline">{phone}</span>
            </a>
          )}
          <button
            className="inline-flex h-11 items-center gap-1.5 rounded-[var(--radius)] px-2.5 text-sm font-semibold text-heading transition-colors hover:bg-muted hover:text-primary"
            onClick={openCartDrawer}
            type="button"
          >
            <ArrowLeft aria-hidden className="size-4" strokeWidth={2} />
            <span className="max-sm:hidden">До кошика</span>
            <span className="sm:hidden">Кошик</span>
          </button>
          {/* The drawer (a portal) opens from the button above; its own header button stays hidden */}
          <div className="hidden">
            <Suspense fallback={null}>
              <Cart />
            </Suspense>
          </div>
        </div>
      </div>
    </header>
  )
}
