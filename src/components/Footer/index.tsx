// Site footer: newsletter band, then the shop's logo (Header global), description and social links,
// up to three link columns and contacts (Footer global); bottom bar with copyright, the offer and privacy links,
// payment methods and «Нагору» (the storefront is always light, no theme selector). On the checkout only the bottom
// bar stays (./HideOnCheckout). Uses cached globals and lucide icons.
import {
  Clock,
  Facebook,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Music2,
  Phone,
  Send,
  Youtube,
} from 'lucide-react'
import Image from 'next/image'
import Link from 'next/link'
import React from 'react'

import { CookieSettingsLink } from '@/components/CookieBanner'
import { CMSLink } from '@/components/Link'
import type { Footer as FooterType, Header, Media } from '@/payload-types'
import { getCachedGlobal } from '@/utilities/getGlobals'

import { BackToTop } from './BackToTop'
import { FooterColumn } from './FooterColumn'
import { HideOnCheckout } from './HideOnCheckout'
import { Newsletter } from './Newsletter'
import { PaymentIcons } from './PaymentIcons'

const { COMPANY_NAME, SITE_NAME } = process.env

const socialIcons = {
  facebook: Facebook,
  instagram: Instagram,
  telegram: Send,
  tiktok: Music2,
  viber: MessageCircle,
  youtube: Youtube,
} as const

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
                <ul className="mt-5 flex gap-2">
                  {footer.socials.map((s) => {
                    const Icon = socialIcons[s.platform]
                    return (
                      <li key={s.id ?? s.platform}>
                        <a
                          aria-label={socialNames[s.platform]}
                          className="flex size-10 items-center justify-center rounded-full border text-heading transition-colors hover:border-primary hover:text-primary"
                          href={s.url}
                          rel="noopener noreferrer"
                          target="_blank"
                        >
                          <Icon className="size-4" />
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
                      <a className="break-all hover:text-primary" href={`mailto:${contacts.email}`}>
                        {contacts.email}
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

        <div className="border-t">
          <div className="container flex flex-col gap-4 py-6 text-xs text-muted-foreground md:flex-row md:items-center md:gap-6">
            <p>
              © {year} {COMPANY_NAME || siteName}
            </p>
            <Link className="hover:text-heading" href="/terms-and-conditions">
              Публічна оферта
            </Link>
            <Link className="hover:text-heading" href="/privacy-policy">
              Політика конфіденційності
            </Link>
            <CookieSettingsLink className="text-left hover:text-heading" />
            <div className="flex flex-wrap items-center gap-2 md:ml-auto">
              <PaymentIcons />
              <BackToTop />
            </div>
          </div>
        </div>
      </div>
    </footer>
  )
}
