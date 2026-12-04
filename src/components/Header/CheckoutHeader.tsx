// The short header of the checkout and thank-you pages (no menu, search, announcement or running line — nothing to
// lead the buyer away): the logo (link home), «Безпечне оформлення» with a lock in the middle, the shop's phone (from
// the Footer global, if set) and «Продовжити покупки» back to the catalogue (not «До кошика»: the order is edited
// right on the checkout, in «Ваше замовлення», so a cart drawer here only repeated it). Not sticky, so it resets --sticky-top for the checkout's
// sticky column. lucide icons.
'use client'

import { ArrowLeft, Lock, Phone } from 'lucide-react'
import Link from 'next/link'
import React, { useEffect } from 'react'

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
          <Link
            className="inline-flex h-11 items-center gap-1.5 rounded-[var(--radius)] px-2.5 text-sm font-semibold text-heading transition-colors hover:bg-muted hover:text-primary"
            href="/shop"
          >
            <ArrowLeft aria-hidden className="size-4" strokeWidth={2} />
            <span className="max-sm:hidden">Продовжити покупки</span>
            <span className="sm:hidden">До покупок</span>
          </Link>
        </div>
      </div>
    </header>
  )
}
