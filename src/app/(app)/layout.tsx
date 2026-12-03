// Root storefront layout: html shell (lang uk), fonts (Inter, Archivo via next/font), theme init, providers (and the
// shop settings from the CheckoutSettings global: free-delivery threshold), admin bar, header, footer
// and the overlays (promo popup, spin wheel, cookie banner: components/Promo).
import type { ReactNode } from 'react'

import { AdminBar } from '@/components/AdminBar'
import { Footer } from '@/components/Footer'
import { Header } from '@/components/Header'
import { LivePreviewListener } from '@/components/LivePreviewListener'
import { Overlays } from '@/components/Promo'
import { ensureStartsWith } from '@/utilities/ensureStartsWith'
import { Providers } from '@/providers'
import { ShopSettingsProvider } from '@/providers/ShopSettings'
import { freeShippingKop } from '@/lib/shipping'
import { getCachedGlobal } from '@/utilities/getGlobals'
import { InitTheme } from '@/providers/Theme/InitTheme'
import { Archivo, Inter } from 'next/font/google'
import React from 'react'
import './globals.css'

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

/* const { SITE_NAME, TWITTER_CREATOR, TWITTER_SITE } = process.env
const baseUrl = process.env.NEXT_PUBLIC_VERCEL_URL
  ? `https://${process.env.NEXT_PUBLIC_VERCEL_URL}`
  : 'http://localhost:3000'
const twitterCreator = TWITTER_CREATOR ? ensureStartsWith(TWITTER_CREATOR, '@') : undefined
const twitterSite = TWITTER_SITE ? ensureStartsWith(TWITTER_SITE, 'https://') : undefined
 */
/* export const metadata = {
  metadataBase: new URL(baseUrl),
  robots: {
    follow: true,
    index: true,
  },
  title: {
    default: SITE_NAME,
    template: `%s | ${SITE_NAME}`,
  },
  ...(twitterCreator &&
    twitterSite && {
      twitter: {
        card: 'summary_large_image',
        creator: twitterCreator,
        site: twitterSite,
      },
    }),
} */

export default async function RootLayout({ children }: { children: ReactNode }) {
  const settings = await getCachedGlobal('checkout-settings', 0)()
  return (
    <html
      className={[sans.variable, heading.variable].join(' ')}
      lang="uk"
      suppressHydrationWarning
    >
      <head>
        <InitTheme />
        <link href="/favicon.ico" rel="icon" sizes="32x32" />
        <link href="/favicon.svg" rel="icon" type="image/svg+xml" />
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
            newDays={settings.newDays ?? 30}
            volume={settings.volumeDefault}
          >
          <AdminBar />
          <LivePreviewListener />

          <Header />
          <main>{children}</main>
          <Footer />
          <Overlays />
          </ShopSettingsProvider>
        </Providers>
      </body>
    </html>
  )
}
