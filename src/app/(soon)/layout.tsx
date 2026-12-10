// Root layout of the «Скоро відкриття» page (its own route group, so none of the shop's header, footer, popups or
// chat render there): html shell (lang uk), the storefront's fonts (src/themes/fonts), styles ((app)/globals.css) and «Тема сайту» (lib/theme), light theme, the
// favicon from the Header global, noindex. Uses utilities/getGlobals, lib/seo.
import type { Metadata } from 'next'
import React, { type ReactNode } from 'react'
import { sizedImage } from '@/utilities/sizedImage'

import { siteName } from '@/lib/seo'
import { themeAttrs, themeCss } from '@/lib/theme'
import { fontClasses } from '@/themes/fonts'
import { defaultTheme } from '@/providers/Theme/shared'
import { getCachedGlobal } from '@/utilities/getGlobals'

import '../(app)/globals.css'

export async function generateMetadata(): Promise<Metadata> {
  const header = await getCachedGlobal('header', 1)()
  const fav = typeof header.favicon === 'object' && header.favicon?.url ? header.favicon : null
  return {
    title: `Скоро відкриття | ${siteName()}`,
    robots: { index: false, follow: false },
    icons: fav
      ? { icon: [{ url: sizedImage(fav.url!, 96) }], apple: [{ url: sizedImage(fav.url!, 256) }] }
      : { icon: [{ url: '/favicon.ico', sizes: '32x32' }] },
  }
}

export default async function SoonLayout({ children }: { children: ReactNode }) {
  const theme = await getCachedGlobal('site-theme', 0)()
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
      </head>
      <body>{children}</body>
    </html>
  )
}
