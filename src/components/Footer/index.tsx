// Site footer: newsletter band, then the shop's logo (Header global), description and social links,
// up to three link columns and contacts (Footer global); bottom bar with copyright, the offer and privacy links,
// payment methods and «Нагору» (the storefront is always light, no theme selector). On the checkout one compact line
// instead (./HideOnCheckout: ©, offer, privacy, cookies and the payment marks, no «Нагору», no room for corner buttons). Social links show the networks' own logos (simple-icons, CC0) in the text colour, filled
// with the network's colour on hover. Uses cached globals, lucide icons and simple-icons.
import { Clock, Mail, MapPin, Phone } from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React from 'react'
import {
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
import type { Footer as FooterType, Header, Media } from '@/payload-types'
import { getCachedGlobal } from '@/utilities/getGlobals'

import { BackToTop } from './BackToTop'
import { FooterColumn } from './FooterColumn'
import { HideOnCheckout, OnlyOnCheckout } from './HideOnCheckout'
import { Newsletter } from './Newsletter'
import { PaymentIcons } from './PaymentIcons'

const { COMPANY_NAME, SITE_NAME } = process.env

const socialIcons: Record<
  'facebook' | 'instagram' | 'telegram' | 'tiktok' | 'viber' | 'youtube',
  SimpleIcon
> = {
  facebook: siFacebook,
  instagram: siInstagram,
  telegram: siTelegram,
  tiktok: siTiktok,
  viber: siViber,
  youtube: siYoutube,
}

const socialNames: Record<keyof typeof socialIcons, string> = {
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
  const columns = footer.columns ?? []
  const year = new Date().getFullYear()

  return (
    <footer className="mt-auto">
      {footer.newsletter?.heading && (
        <Newsletter heading={footer.newsletter.heading} text={footer.newsletter.text} />
      )}

      <div data-section="footer">
        <HideOnCheckout>
          <div className="container grid grid-cols-1 gap-x-6 pt-12 pb-8 md:grid-cols-3 md:gap-y-10 md:pt-20 md:pb-12 lg:grid-cols-[1.4fr_repeat(4,1fr)] lg:gap-8">
            <div className="border-b pb-8 md:col-span-3 md:border-0 md:pb-0 lg:col-span-1 lg:pr-8">
              <Link aria-label={`${siteName} — на головну`} className="inline-block" href="/">
                {logo?.url && logo.width && logo.height ? (
                  <Image
                    alt={logo.alt || siteName}
                    className="h-12 w-auto"
                    height={logo.height}
                    src={logo.url}
                    width={logo.width}
                  />
                ) : (
                  <span className="font-heading text-2xl font-bold text-heading">{siteName}</span>
                )}
              </Link>
              {footer.about && (
                <p className="mt-4 max-w-sm text-sm leading-relaxed">{footer.about}</p>
              )}
              {footer.socials && footer.socials.length > 0 && (
                <ul className="mt-5 flex flex-wrap gap-2">
                  {footer.socials.map((s) => {
                    const icon = socialIcons[s.platform]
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
                          <svg aria-hidden className="size-[18px] fill-current" viewBox="0 0 24 24">
                            <path d={icon.path} />
                          </svg>
                        </a>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            {columns.map((col) => (
              <FooterColumn heading={col.heading} key={col.id ?? col.heading}>
                <ul className="flex flex-col gap-2.5 text-sm leading-[22px]">
                  {(col.links ?? []).map((l, i) => (
                    <li key={l.id ?? i}>
                      <CMSLink
                        {...l.link}
                        className="text-foreground transition-colors hover:text-primary"
                      />
                    </li>
                  ))}
                </ul>
              </FooterColumn>
            ))}

            {(contacts.address || contacts.phone || contacts.email || contacts.hours) && (
              <FooterColumn heading="Контакти">
                <ul className="flex flex-col gap-2.5 text-sm leading-[22px]">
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
                        className="min-w-0 [overflow-wrap:anywhere] hover:text-primary"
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
          <div className="border-t">
            <div className="container flex flex-wrap items-center justify-center gap-x-4 gap-y-1 py-5 text-xs text-muted-foreground md:justify-between">
              <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
                <span>
                  © {year} {COMPANY_NAME || siteName}
                </span>
                <Link className="py-1.5 hover:text-heading" href="/terms-and-conditions">
                  Оферта
                </Link>
                <Link className="py-1.5 hover:text-heading" href="/privacy-policy">
                  Конфіденційність
                </Link>
                <CookieSettingsLink className="py-1.5 hover:text-heading" />
              </p>
              <PaymentIcons />
            </div>
          </div>
        </OnlyOnCheckout>
        <HideOnCheckout>
          <div className="border-t">
            {/* Room under it for the floating corner buttons (gift, contact) at the page end — only where they would cover
              it: below 1536 px the content reaches the corners; wider, only while the gift is the wide «Ваш код» pill
              (globals.css .footer-bottom) */}
            <div className="footer-bottom container flex flex-col items-start gap-x-6 gap-y-1 pt-5 pb-24 text-xs text-muted-foreground md:flex-row md:flex-wrap md:items-center [&>a]:py-2 [&>a]:whitespace-nowrap [&>button]:py-2 [&>button]:whitespace-nowrap">
              <p className="py-2 whitespace-nowrap">
                © {year} {COMPANY_NAME || siteName}
              </p>
              <Link className="hover:text-heading" href="/terms-and-conditions">
                Публічна оферта
              </Link>
              <Link className="hover:text-heading" href="/privacy-policy">
                Політика конфіденційності
              </Link>
              <CookieSettingsLink className="text-left hover:text-heading" />
              <div className="flex flex-wrap items-center gap-2 pt-2 md:ml-auto md:pt-0">
                <PaymentIcons />
                <BackToTop />
              </div>
            </div>
          </div>
        </HideOnCheckout>
      </div>
    </footer>
  )
}
