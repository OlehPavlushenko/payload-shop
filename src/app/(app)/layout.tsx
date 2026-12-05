// Root storefront layout: html shell (lang uk), fonts (Inter, Archivo, the accent Cormorant Garamond via next/font), theme init, providers (and the
// shop settings from the CheckoutSettings global: free-delivery threshold; the promo badges of automatic discounts,
// lib/discounts/promoBadges.server), admin bar, header, footer
// and the overlays (promo popup, spin wheel, cookie banner: components/Promo). Default metadata: lib/seo; the tab
// icon is «Іконка сайту (favicon)» from the Header global (fallback /favicon.ico).
import { renderTime } from '@/utilities/renderTime'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import { AdminBar } from '@/components/AdminBar'
import { Footer } from '@/components/Footer'
import { Header } from '@/components/Header'
import { LivePreviewListener } from '@/components/LivePreviewListener'
import { Overlays } from '@/components/Promo'
import { FloatingContact } from '@/components/FloatingContact'
import { SocialProofProvider } from '@/components/social/SocialProof'
import { CompareBar } from '@/components/compare/CompareBar'
import { getSocialProof } from '@/lib/socialProof.server'
import { getPromoBadges } from '@/lib/discounts/promoBadges.server'
import { Providers } from '@/providers'
import { ShopSettingsProvider } from '@/providers/ShopSettings'
import { freeShippingKop } from '@/lib/shipping'
import { getCachedGlobal } from '@/utilities/getGlobals'
import { defaultOgImage, ogBase, siteName, siteUrl } from '@/lib/seo'
import { InitTheme } from '@/providers/Theme/InitTheme'
import { Archivo, Cormorant_Garamond, Inter } from 'next/font/google'
import React from 'react'
import './globals.css'
import { bonusSettingsOf } from '@/lib/bonuses'

// Body text: Inter. Headings: Archivo 700 like the BioHarmony theme; Archivo has no Cyrillic, so Cyrillic
// letters fall back to Arial Bold — exactly what the Shopify store shows. No metric-adjusted fallback face,
// or the Cyrillic glyphs would be resized.
const sans = Inter({ subsets: ['latin', 'cyrillic'], variable: '--font-sans-family', display: 'swap' })
const heading = Archivo({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-heading-family',
  display: 'swap',
  fallback: ['Arial', 'Helvetica', 'sans-serif'],
  adjustFontFallback: false,
})
// The accent word of a heading («Фаворити *клієнтів*», components/Accent): Cormorant Garamond italic 600 — one face
const accent = Cormorant_Garamond({
  subsets: ['latin', 'cyrillic'],
  weight: '600',
  style: 'italic',
  variable: '--font-accent-family',
  display: 'swap',
})

// The site's base for every relative URL in metadata (canonical, Open Graph), «Сторінка | Магазин» titles, the
// shop's description and share image as defaults (lib/seo), Ukrainian locale.
export async function generateMetadata(): Promise<Metadata> {
  const footer = await getCachedGlobal('footer', 0)()
  const description = footer.about || undefined
  // «Іконка сайту» from the admin; also the phone home-screen icon
  const header = await getCachedGlobal('header', 1)()
  const fav = typeof header.favicon === 'object' && header.favicon?.url ? header.favicon : null
  const icons: Metadata['icons'] = fav
    ? {
        icon: [{ url: fav.url!, ...(fav.mimeType ? { type: fav.mimeType } : {}) }],
        apple: [{ url: fav.url! }],
      }
    : { icon: [{ url: '/favicon.ico', sizes: '32x32' }] }
  return {
    icons,
    metadataBase: new URL(siteUrl()),
    title: { default: siteName(), template: `%s | ${siteName()}` },
    description,
    openGraph: { ...ogBase(), title: siteName(), ...(description ? { description } : {}), images: await defaultOgImage() },
    twitter: { card: 'summary_large_image' },
  }
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const settings = await getCachedGlobal('checkout-settings', 0)()
  // «Купили N разів за тиждень» from real orders, for every card on the page
  const proof = await getSocialProof()
  // «−10%», «2+1» on cards and «−10% на Biox до неділі» on product pages
  const promoBadges = await getPromoBadges()
  return (
    <html
      className={[sans.variable, heading.variable, accent.variable].join(' ')}
      lang="uk"
      suppressHydrationWarning
    >
      <head>
        <InitTheme />
      </head>
      <body>
        <Providers>
          <ShopSettingsProvider
            delivery={{
              cutoff: settings.delivery?.cutoff,
              transitDays: settings.delivery?.transitDays,
              workDays: (settings.delivery?.workDays ?? []).map(Number),
              holidays: (settings.delivery?.holidays ?? '').split(/\s+/).filter(Boolean),
            }}
            freeShipping={freeShippingKop(settings.freeShippingFrom)}
            installments={{
              enabled: settings.installments?.enabled ?? true,
              maxMonths: settings.installments?.maxMonths ?? 10,
              minSum: settings.installments?.minSum ?? 500,
            }}
            bonuses={bonusSettingsOf(settings.bonuses)}
            newDays={settings.newDays ?? 30}
            renderedAt={renderTime()}
            variantDisplay={{
              swatch: settings.variantDisplay?.swatch === 'photo' ? 'photo' : 'colour',
              byType: Object.fromEntries(
                (settings.variantDisplay?.byType ?? []).filter((r) => r.variantType).map((r) => [r.variantType!, r.swatch === 'colour' ? 'colour' : 'photo']),
              ),
              cardButton: settings.variantDisplay?.cardButton === 'page' ? 'page' : 'quick',
            }}
            volume={settings.volumeDefault}
            promoBadges={promoBadges}
          >
          <SocialProofProvider data={proof}>
          <AdminBar />
          <LivePreviewListener />

          <Header />
          <main>{children}</main>
          <Footer />
          <Overlays />
          <FloatingContact />
          <CompareBar />
          </SocialProofProvider>
          </ShopSettingsProvider>
        </Providers>
      </body>
    </html>
  )
}
