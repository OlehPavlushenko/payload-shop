// The short header of the checkout and thank-you pages (no menu, search, announcement or running line — nothing to
// lead the buyer away): the logo (link home), «Безпечне оформлення» with a lock (centred from tablets, beside the
// phone on phones — reassurance where the old «До покупок» exit used to be) and the shop's phone (from the Footer
// global, if set; the number shows from desktops). «Продовжити покупки» lives in the order's item list now
// (checkout/OrderItems), the thank-you page has its own button. Not sticky, so it resets --sticky-top for the
// checkout's sticky column. lucide icons.
'use client'

import { Lock, Phone } from 'lucide-react'
import Link from 'next/link'
import React, { useEffect } from 'react'

export function CheckoutHeader({
  logo,
  phone,
  siteName,
}: {
  logo: React.ReactNode
  phone?: string
  siteName: string
}) {
  useEffect(() => {
    document.documentElement.style.setProperty('--sticky-top', '24px')
  }, [])

  return (
    <header className="border-b bg-background" data-section="header">
      <div className="container flex h-16 items-center justify-between gap-3 sm:grid sm:grid-cols-[1fr_auto_1fr] md:h-[72px]">
        <Link aria-label={`${siteName} — на головну`} className="justify-self-start" href="/">
          {logo}
        </Link>

        <p className="flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap text-heading max-[379px]:gap-1 max-[379px]:text-xs sm:text-sm">
          <Lock aria-hidden className="size-4 text-primary" strokeWidth={2} />
          Безпечне оформлення
        </p>

        <div className="flex items-center justify-end max-sm:-mr-2">
          {phone && (
            <a
              aria-label={`Подзвонити: ${phone}`}
              className="inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-[var(--radius)] px-2.5 text-sm font-semibold text-heading transition-colors hover:bg-muted hover:text-primary"
              href={`tel:${phone.replace(/[^\d+]/g, '')}`}
            >
              <Phone aria-hidden className="size-4" strokeWidth={1.75} />
              <span className="hidden lg:inline">{phone}</span>
            </a>
          )}
        </div>
      </div>
    </header>
  )
}
