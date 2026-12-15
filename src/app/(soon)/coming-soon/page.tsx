// /coming-soon — the «Скоро відкриття» page that src/proxy.ts shows instead of the shop while it is closed
// («Доступ до магазину»). One calm centred column on the site's background: the logo (Header global), the heading
// and text, a countdown when an opening date is set, «Повідомити про відкриття» (e-mail → Subscribers), then
// «Є пароль?» and «Я адміністратор — увійти» (/next/store-access/admin). If the shop is already open it says so
// with a link home (no redirect: the proxy keeps its state up to 30 s, a redirect could loop). Read per request.
// Uses lib/storeAccess.server, components/ComingSoon.
import type { Media } from '@/payload-types'
import Image from 'next/image'
import React from 'react'

import { Countdown, NotifyForm, PasswordForm } from '@/components/ComingSoon'
import { siteName } from '@/lib/seo'
import { getStoreAccess } from '@/lib/storeAccess.server'
import { getCachedGlobal } from '@/utilities/getGlobals'

export const dynamic = 'force-dynamic'

/** The opening date, if it is still ahead (a past date shows no countdown). */
const ahead = (iso: string | null) => (iso && new Date(iso).getTime() > Date.now() ? iso : null)

export default async function ComingSoonPage() {
  const [s, header] = await Promise.all([getStoreAccess(), getCachedGlobal('header', 1)()])
  const logo = header.logo && typeof header.logo === 'object' ? (header.logo as Media) : null
  const name = siteName()
  const opensAt = ahead(s.opensAt)

  return (
    <div
      className="relative flex min-h-dvh flex-col overflow-hidden bg-background"
      data-section="coming-soon"
    >
      {/* A soft green glow behind the column: the shop's colour without a band */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-130 bg-[radial-gradient(60%_70%_at_50%_0%,color-mix(in_srgb,var(--primary)_12%,transparent),transparent)]"
      />
      <main className="relative mx-auto flex w-full max-w-xl flex-1 flex-col items-center px-5 pt-14 pb-10 text-center md:pt-24">
        {logo?.url && logo.width && logo.height ? (
          <Image
            alt={logo.alt || name}
            className="h-10 w-auto md:h-12"
            height={logo.height}
            priority
            src={logo.url}
            width={logo.width}
          />
        ) : (
          <span className="font-heading text-3xl font-bold text-heading">{name}</span>
        )}

        <h1 className="mt-10 text-[34px] leading-tight md:mt-14 md:text-5xl">
          {s.closed ? s.heading : 'Магазин уже відкритий'}
        </h1>
        {s.closed && s.text && (
          <p className="mt-4 max-w-md text-base text-muted-foreground md:text-lg">{s.text}</p>
        )}

        {!s.closed ? (
          // A full page load: the shop has its own root layout
          // eslint-disable-next-line @next/next/no-html-link-for-pages
          <a
            className="mt-8 inline-flex h-12 items-center rounded-(--btn-radius) bg-primary px-7 font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
            href="/"
          >
            Перейти до магазину
          </a>
        ) : (
          <>
            {opensAt && <Countdown to={opensAt} />}
            {s.notifyForm && <NotifyForm />}
            <PasswordForm />
          </>
        )}
      </main>

      <footer className="relative flex flex-col items-center gap-2 px-5 pb-8 text-sm text-muted-foreground sm:flex-row sm:justify-center sm:gap-6">
        <span>
          © {new Date().getFullYear()} {name}
        </span>
        {/* A route handler (sets the cookie and redirects), not a page */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a
          className="underline-offset-4 hover:text-heading hover:underline"
          href="/next/store-access/admin"
        >
          Я адміністратор — увійти
        </a>
      </footer>
    </div>
  )
}
