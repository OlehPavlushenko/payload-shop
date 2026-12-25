// Site footer: the shop's logo (Header global), description, the newsletter form (./Newsletter) and social links,
// up to three link columns and contacts (Footer global); bottom bar with copyright, the offer and privacy links,
// payment methods and «Нагору» (the storefront is always light, no theme selector). On the checkout one compact line
// instead (./HideOnCheckout: ©, offer, privacy, cookies, the payment marks and «Нагору»; no corner buttons there). Social links show the networks' own logos (simple-icons, CC0) in the text colour, filled
// with the network's colour on hover. Uses cached globals, lucide icons and simple-icons.
import { pathOn } from '@/lib/features'
import { Clock, Mail, MapPin, Phone } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React from 'react'
import {
  siEtsy,
  siFacebook,
  siInstagram,
  siTelegram,
  siTiktok,
  siViber,
  siYoutube,
  type SimpleIcon,
} from 'simple-icons'

import { CookieSettingsLink } from '@/components/CookieBanner'
import { CMSLink } from '@/components/Link'
import { cn } from '@/utilities/cn'
import { tieNumbers } from '@/utilities/tieNumbers'
import type { Footer as FooterType, Header, Media } from '@/payload-types'
import { getCachedGlobal } from '@/utilities/getGlobals'

import { BackToTop } from './BackToTop'
import { FooterColumn } from './FooterColumn'
import { FooterActive } from './FooterActive'
import { HideOnCheckout, OnlyOnCheckout } from './HideOnCheckout'
import { Newsletter } from './Newsletter'
import { PaymentIcons } from './PaymentIcons'

const { COMPANY_NAME, SITE_NAME } = process.env

const socialIcons: Record<
  'etsy' | 'facebook' | 'instagram' | 'telegram' | 'tiktok' | 'viber' | 'youtube',
  SimpleIcon
> = {
  etsy: siEtsy,
  facebook: siFacebook,
  instagram: siInstagram,
  telegram: siTelegram,
  tiktok: siTiktok,
  viber: siViber,
  youtube: siYoutube,
}

// Marks that don't sit well in a round button beside the others get their own cut: Telegram is a disc (a disc in a circle) —
// only its plane is drawn; Etsy's «E» fills the whole square — a little air around it
const PLANE = siTelegram.path.split(/z/i)[1].replace(/^m([\d.]+)[ ,]?([\d.]+)/, (_, x, y) => {
  const [, x0, y0] = siTelegram.path.match(/^M([\d.]+) ([\d.]+)/) ?? []
  return `M${Number(x0) + Number(x)} ${Number(y0) + Number(y)}`
})
const cuts: Partial<Record<keyof typeof socialIcons, { path: string; viewBox: string }>> = {
  telegram: { path: PLANE, viewBox: '4.6 4.9 14 14' },
  etsy: { path: siEtsy.path, viewBox: '-2.5 -2.5 29 29' },
}

const socialNames: Record<keyof typeof socialIcons, string> = {
  etsy: 'Etsy',
  facebook: 'Facebook',
  instagram: 'Instagram',
  telegram: 'Telegram',
  tiktok: 'TikTok',
  viber: 'Viber',
  youtube: 'YouTube',
}

export async function Footer() {
  const [footer, header] = await Promise.all([
    getCachedGlobal('footer', 1)() as Promise<FooterType>,
    getCachedGlobal('header', 1)() as Promise<Header>,
  ])
  const siteName = SITE_NAME || 'Магазин'
  const logo = header.logo && typeof header.logo === 'object' ? (header.logo as Media) : null
  const contacts = footer.contacts ?? {}
  // Links to an app that is off (/bundle, /quiz…) are left out (lib/features pathOn)
  const columns = (footer.columns ?? []).map((c) => ({
    ...c,
    links: c.links?.filter((l) => pathOn(l.link?.url)),
  }))
  const copyright = `© ${new Date().getFullYear()} ${COMPANY_NAME || siteName}`

  return (
    <footer className="site-footer mt-auto">
      <FooterActive />
      {/* White, with a line on top: the footer reads as its own part after the page's last section */}
      <div className="border-t bg-card" data-section="footer">
        <HideOnCheckout>
          <div
            data-floating-avoid
            className="container grid grid-cols-1 gap-x-6 pt-12 pb-8 md:grid-cols-2 md:gap-y-10 md:pt-20 md:pb-12 lg:grid-cols-4 lg:gap-8 xl:grid-cols-[1.3fr_0.95fr_0.95fr_0.95fr_1.35fr]"
          >
            {/* data-floating-avoid on this grid: the gift button fades out while it would cover any footer link,
                the newsletter field or the social icons (utilities/useFloatingLift) */}
            <div className="border-b pb-8 md:col-span-2 md:grid md:grid-cols-2 md:gap-x-10 md:border-0 md:pb-0 lg:col-span-4 xl:col-span-1 xl:block xl:pr-4">
              {/* Tablets and small desktops: the logo with the text on the left, the newsletter and socials on the
                  right (stacked, the right half of the row was empty); wide desktops and phones: one column */}
              <div>
                <Link
                  aria-label={`${siteName} — на головну`}
                  className="footer-logo inline-block"
                  href="/"
                >
                  {logo?.url && logo.width && logo.height ? (
                    <Image
                      alt={logo.alt || siteName}
                      className="h-12 w-auto"
                      // Its size on the page (48 px high), so the copy fits it and not the upload's own width
                      height={48}
                      src={logo.url}
                      width={Math.round((logo.width / logo.height) * 48)}
                    />
                  ) : (
                    <span className="font-heading text-2xl font-bold text-heading">{siteName}</span>
                  )}
                </Link>
                {footer.about && (
                  <p className="mt-4 max-w-sm text-sm leading-relaxed text-pretty">
                    {tieNumbers(footer.about)}
                  </p>
                )}
              </div>
              <div className="md:[&>*:first-child]:mt-0 xl:[&>*:first-child]:mt-6">
                {footer.newsletter?.heading && (
                  <Newsletter heading={footer.newsletter.heading} text={footer.newsletter.text} />
                )}
                {footer.socials && footer.socials.length > 0 && (
                  <ul
                    className={cn(
                      'flex flex-wrap gap-2',
                      // Six and more fit the narrow desktop column in one row only when small
                      footer.socials.length > 5 && 'xl:gap-1.5 xl:[&_a]:size-8 xl:[&_svg]:size-4',
                      footer.newsletter?.heading ? 'mt-2' : 'mt-5',
                    )}
                  >
                    {footer.socials.map((s) => {
                      const icon = socialIcons[s.platform]
                      const cut = cuts[s.platform]
                      return (
                        <li key={s.id ?? s.platform}>
                          <a
                            aria-label={socialNames[s.platform]}
                            className="flex size-10 items-center justify-center rounded-full border text-heading transition-colors hover:border-[var(--brand)] hover:bg-[var(--brand)] hover:text-white"
                            href={s.url}
                            rel="noopener noreferrer"
                            style={{ '--brand': `#${icon.hex}` } as React.CSSProperties}
                            target="_blank"
                          >
                            <svg
                              aria-hidden
                              className="size-4.5 fill-current"
                              viewBox={cut?.viewBox ?? '0 0 24 24'}
                            >
                              <path d={cut?.path ?? icon.path} />
                            </svg>
                          </a>
                        </li>
                      )
                    })}
                  </ul>
                )}
              </div>
            </div>

            {columns.map((col) => (
              <FooterColumn heading={col.heading} key={col.id ?? col.heading}>
                <ul className="flex flex-col gap-2.5 text-sm leading-5.5">
                  {(col.links ?? []).map((l, i) => (
                    <li key={l.id ?? i}>
                      <CMSLink
                        {...l.link}
                        className="text-foreground transition-colors hover:text-primary xl:whitespace-nowrap"
                      />
                    </li>
                  ))}
                </ul>
              </FooterColumn>
            ))}

            {(contacts.address || contacts.phone || contacts.email || contacts.hours) && (
              <FooterColumn heading="Контакти">
                <ul className="flex flex-col gap-2.5 text-sm leading-5.5">
                  {contacts.address && (
                    <li className="flex gap-2.5">
                      <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      {contacts.address}
                    </li>
                  )}
                  {contacts.phone && (
                    <li className="flex gap-2.5">
                      <Phone className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      <a
                        className="hover:text-primary"
                        href={`tel:${contacts.phone.replace(/[^\d+]/g, '')}`}
                      >
                        {contacts.phone}
                      </a>
                    </li>
                  )}
                  {contacts.email && (
                    <li className="flex gap-2.5">
                      <Mail className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      {/* A narrow column breaks the address only after «@», never inside a word */}
                      <a
                        className="min-w-0 wrap-anywhere hover:text-primary"
                        href={`mailto:${contacts.email}`}
                      >
                        {contacts.email.split('@')[0]}
                        {contacts.email.includes('@') && (
                          <>
                            @<wbr />
                            {contacts.email.split('@').slice(1).join('@')}
                          </>
                        )}
                      </a>
                    </li>
                  )}
                  {contacts.hours && (
                    <li className="flex gap-2.5">
                      <Clock className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                      {contacts.hours}
                    </li>
                  )}
                </ul>
              </FooterColumn>
            )}
          </div>
        </HideOnCheckout>

        <OnlyOnCheckout>
          <BottomBar copyright={copyright} short />
        </OnlyOnCheckout>
        <HideOnCheckout>
          <BottomBar copyright={copyright} />
        </HideOnCheckout>
      </div>
    </footer>
  )
}

/**
 * The bottom bar (the same on every page, shorter link names on the checkout). Phones and tablets: payment marks with
 * «Нагору» at the right edge, then the links in one wrapping row, then ©, all left-aligned; desktop: one row.
 * data-floating-dodge: the floating corner buttons rise above it on desktops and step aside on phones
 * (utilities/useFloatingLift), so no empty strip under it.
 */
function BottomBar({ copyright, short = false }: { copyright: string; short?: boolean }) {
  return (
    <div className="border-t">
      <div
        className="container flex flex-col gap-3 py-5 text-xs text-muted-foreground lg:flex-row lg:items-center lg:justify-between"
        data-floating-dodge
      >
        <div className="flex items-center justify-between gap-3 lg:order-last lg:justify-end">
          <PaymentIcons />
          <BackToTop />
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:gap-x-5">
          <nav aria-label="Документи" className="flex flex-wrap gap-x-4 sm:order-last">
            <Link
              className="py-1.5 whitespace-nowrap hover:text-heading"
              href="/terms-and-conditions"
            >
              {short ? 'Оферта' : 'Публічна оферта'}
            </Link>
            <Link className="py-1.5 whitespace-nowrap hover:text-heading" href="/privacy-policy">
              {short ? 'Конфіденційність' : 'Політика конфіденційності'}
            </Link>
            <CookieSettingsLink className="py-1.5 whitespace-nowrap hover:text-heading" />
          </nav>
          <p className="py-1.5 whitespace-nowrap">{copyright}</p>
        </div>
      </div>
    </div>
  )
}
