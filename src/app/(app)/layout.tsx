// Root storefront layout: html shell (lang uk), fonts (src/themes/fonts) and the «Тема сайту» CSS (lib/theme), theme init, the product-variant paint guard (components/product/variantFlag), the A/B tests' head script and counter (lib/ab, components/AbTrack), providers (and the
// shop settings from the CheckoutSettings global: free-delivery threshold; the promo badges of automatic discounts,
// lib/discounts/promoBadges.server), admin bar, header, footer, the team's «Зауваження» layer (components/Remarks, staff only)
// and the overlays (promo popup, spin wheel, cookie banner: components/Promo). Default metadata: lib/seo; the tab
// icon is «Іконка сайту (favicon)» from the Header global (fallback /favicon.ico).
import { renderTime } from '@/utilities/renderTime'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'

import { AdminBar } from '@/components/AdminBar'
import { Footer } from '@/themes/active/Footer'
import { Header } from '@/components/Header'
import { LivePreviewListener } from '@/components/LivePreviewListener'
import { Overlays } from '@/components/Promo'
import { FloatingContact } from '@/components/FloatingContact'
import { SocialProofProvider } from '@/components/social/SocialProof'
import { CompareBar } from '@/components/compare/CompareBar'
import { getSocialProof } from '@/lib/socialProof.server'
import { getVariantTypeLabels } from '@/lib/variantTypes.server'
import { getPromoBadges } from '@/lib/discounts/promoBadges.server'
import { Providers } from '@/providers'
import { NavProgress } from '@/components/NavProgress'
import { AdPixels } from '@/components/AdPixels'
import { ThemePreview } from '@/components/ThemePreview'
import { Remarks } from '@/components/Remarks'
import { ShopSettingsProvider } from '@/providers/ShopSettings'
import { SpeedTrack } from '@/components/SpeedTrack'
import { freeShippingKop } from '@/lib/shipping'
import { getCachedGlobal } from '@/utilities/getGlobals'
import { defaultOgImage, ogBase, siteName, siteUrl } from '@/lib/seo'
import { defaultTheme } from '@/providers/Theme/shared'
import { fontClasses } from '@/themes/fonts'
import { themeAttrs, themeCss } from '@/lib/theme'
import { VARIANT_FLAG_SCRIPT } from '@/components/product/variantFlag'
import { EARLY_PRESS_SCRIPT } from '@/utilities/earlyPress'
import { AbTrack } from '@/components/AbTrack'
import { abScript } from '@/lib/ab'
import { getAb } from '@/lib/ab.server'
import React from 'react'
import './globals.css'
import { bonusSettingsOf } from '@/lib/bonuses'
import { featureOn } from '@/lib/features'
import { subRulesOf } from '@/lib/subscriptions'
import { sizedImage } from '@/utilities/sizedImage'

// The site's base for every relative URL in metadata (canonical, Open Graph), «Сторінка | Магазин» titles, the
// shop's description and share image as defaults (lib/seo), Ukrainian locale.
export async function generateMetadata(): Promise<Metadata> {
  // Independent reads, side by side (each is cached; a cold start waits for the slowest, not the sum)
  const [footer, header, se, ogImages] = await Promise.all([
    getCachedGlobal('footer', 0)(),
    getCachedGlobal('header', 1)(),
    getCachedGlobal('search-engines', 0)().catch(() => null),
    defaultOgImage(),
  ])
  const description = footer.about || undefined
  // «Іконка сайту» from the admin; also the phone home-screen icon. Through the image optimizer at icon size: the
  // uploaded file can be a 100 KB PNG that every tab downloaded at full size
  const fav = typeof header.favicon === 'object' && header.favicon?.url ? header.favicon : null
  const icons: Metadata['icons'] = fav
    ? {
        icon: [{ url: sizedImage(fav.url!, 96) }],
        apple: [{ url: sizedImage(fav.url!, 256) }],
      }
    : { icon: [{ url: '/favicon.ico', sizes: '32x32' }] }
  // Site verification for Google Search Console and Bing Webmaster Tools («Пошукові системи й ШІ»)
  const verification: Metadata['verification'] =
    se?.googleVerification || se?.bingVerification
      ? {
          ...(se.googleVerification ? { google: se.googleVerification.trim() } : {}),
          ...(se.bingVerification
            ? { other: { 'msvalidate.01': se.bingVerification.trim() } }
            : {}),
        }
      : undefined
  return {
    icons,
    verification,
    metadataBase: new URL(siteUrl()),
    title: { default: siteName(), template: `%s | ${siteName()}` },
    description,
    openGraph: {
      ...ogBase(),
      title: siteName(),
      ...(description ? { description } : {}),
      images: ogImages,
    },
    twitter: { card: 'summary_large_image' },
  }
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Independent reads, side by side:
  // - «Купили N разів за тиждень» from real orders, for every card on the page;
  // - «−10%», «2+1» on cards and «−10% на Biox до неділі» on product pages;
  // - «Тема сайту»: the preset's colours, fonts and radius as CSS variables (lib/theme);
  // - A/B tests: the visitor's variant is chosen in <head>, before the first paint (lib/ab).
  const [settings, proof, promoBadges, theme, { live: abTests }, variantTypeLabels] =
    await Promise.all([
      getCachedGlobal('checkout-settings', 0)(),
      getSocialProof(),
      getPromoBadges(),
      getCachedGlobal('site-theme', 0)(),
      getAb(),
      getVariantTypeLabels(),
    ])
  const css = themeCss(theme)
  return (
    <html
      {...themeAttrs(theme)}
      className={fontClasses}
      data-theme={defaultTheme}
      lang="uk"
      suppressHydrationWarning
    >
      <head>
        {css ? <style id="site-theme" dangerouslySetInnerHTML={{ __html: css }} /> : null}
        {/* The 404 page renders this layout on the client as well: in dev React then logs «Encountered a script tag
            while rendering React component» (dev-only, harmless there: the flag is for product pages). next/script
            beforeInteractive renders the same tag and the same warning. */}
        <script dangerouslySetInnerHTML={{ __html: VARIANT_FLAG_SCRIPT }} />
        <script dangerouslySetInnerHTML={{ __html: EARLY_PRESS_SCRIPT }} />
        {abTests.length > 0 && <script dangerouslySetInnerHTML={{ __html: abScript(abTests) }} />}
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
            course={{
              pieces: !!settings.course?.pieces,
              guarantee: settings.course?.guarantee?.trim() || null,
              guaranteeLink: settings.course?.guaranteeLink?.trim() || null,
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
              typeLabels: variantTypeLabels,
              hideOnCards: settings.variantDisplay?.cardSwatches === 'hide',
              swatch: settings.variantDisplay?.swatch === 'photo' ? 'photo' : 'colour',
              byType: Object.fromEntries(
                (settings.variantDisplay?.byType ?? [])
                  .filter((r) => r.variantType)
                  .map((r) => [r.variantType!, r.swatch === 'colour' ? 'colour' : 'photo']),
              ),
              cardButton: settings.variantDisplay?.cardButton === 'page' ? 'page' : 'quick',
            }}
            volume={settings.volumeDefault}
            promoBadges={promoBadges}
            subscriptions={featureOn('subscriptions') ? subRulesOf(settings.subscriptions) : null}
          >
            <SocialProofProvider data={proof}>
              <NavProgress />
              <AdminBar />
              <LivePreviewListener />
              <AdPixels />
              <ThemePreview />
              <AbTrack tests={abTests} />
              <SpeedTrack />

              <Header />
              <main>{children}</main>
              <Footer />
              <Overlays />
              <FloatingContact />
              <CompareBar />
              {/* REMARKS_PUBLIC=1 (a demo): every visitor gets the layer, not only the team */}
              <Remarks everyone={process.env.REMARKS_PUBLIC === '1'} />
            </SocialProofProvider>
          </ShopSettingsProvider>
        </Providers>
      </body>
    </html>
  )
}
