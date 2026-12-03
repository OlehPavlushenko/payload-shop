// Root layout of the «Скоро відкриття» page (its own route group, so none of the shop's header, footer, popups or
// chat render there): html shell (lang uk), the storefront's fonts and styles ((app)/globals.css), light theme, the
// favicon from the Header global, noindex. Uses next/font, utilities/getGlobals, lib/seo.
import type { Metadata } from 'next'
import { Archivo, Inter } from 'next/font/google'
import React, { type ReactNode } from 'react'

import { siteName } from '@/lib/seo'
import { InitTheme } from '@/providers/Theme/InitTheme'
import { getCachedGlobal } from '@/utilities/getGlobals'

import '../(app)/globals.css'

// Same faces as the shop (app/(app)/layout.tsx): Inter for text, Archivo for headings (Cyrillic falls back to Arial Bold)
const sans = Inter({ subsets: ['latin', 'cyrillic'], variable: '--font-sans-family', display: 'swap' })
const heading = Archivo({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-heading-family',
  display: 'swap',
  fallback: ['Arial', 'Helvetica', 'sans-serif'],
  adjustFontFallback: false,
})

export async function generateMetadata(): Promise<Metadata> {
  const header = await getCachedGlobal('header', 1)()
  const fav = typeof header.favicon === 'object' && header.favicon?.url ? header.favicon : null
  return {
    title: `Скоро відкриття | ${siteName()}`,
    robots: { index: false, follow: false },
    icons: fav ? { icon: [{ url: fav.url! }], apple: [{ url: fav.url! }] } : { icon: [{ url: '/favicon.ico', sizes: '32x32' }] },
  }
}

export default function SoonLayout({ children }: { children: ReactNode }) {
  return (
    <html className={[sans.variable, heading.variable].join(' ')} lang="uk" suppressHydrationWarning>
      <head>
        <InitTheme />
      </head>
      <body>{children}</body>
    </html>
  )
}
