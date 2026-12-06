// The storefront's fonts (next/font/google), one variable each (--ff-<key>, loraItalic → --ff-lora-italic); a theme preset (src/themes/presets) points the
// shop's --font-sans-family / --font-heading-family / --font-accent-family at them (lib/theme). Every face is
// declared here so any preset can use it; the browser downloads only the faces the page uses, and only the
// default preset's are preloaded. Used by the storefront and «Скоро відкриття» root layouts.
import { Archivo, Cormorant_Garamond, Inter, Lora, Manrope } from 'next/font/google'

import type { FontKey } from './presets'

// Body text: Inter. Headings: Archivo 700 like the BioHarmony theme; Archivo has no Cyrillic, so Cyrillic
// letters fall back to Arial Bold — exactly what the old store showed. No metric-adjusted fallback face,
// or the Cyrillic glyphs would be resized.
const inter = Inter({ subsets: ['latin', 'cyrillic'], variable: '--ff-inter', display: 'swap' })
const archivo = Archivo({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--ff-archivo',
  display: 'swap',
  fallback: ['Arial', 'Helvetica', 'sans-serif'],
  adjustFontFallback: false,
})
// The accent word of a heading («Фаворити *клієнтів*», components/Accent): Cormorant Garamond italic 600 — one face
const cormorant = Cormorant_Garamond({ subsets: ['latin', 'cyrillic'], weight: '600', style: 'italic', variable: '--ff-cormorant', display: 'swap' })
// The «Теракота» preset
const manrope = Manrope({ subsets: ['latin', 'cyrillic'], variable: '--ff-manrope', display: 'swap', preload: false })
const lora = Lora({ subsets: ['latin', 'cyrillic'], weight: ['600', '700'], variable: '--ff-lora', display: 'swap', preload: false })
const loraItalic = Lora({ subsets: ['latin', 'cyrillic'], weight: '600', style: 'italic', variable: '--ff-lora-italic', display: 'swap', preload: false })

const FONTS: Record<FontKey, { variable: string }> = { inter, archivo, cormorant, manrope, lora, loraItalic }

/** Classes for <html>: every font's variable. */
export const fontClasses = Object.values(FONTS)
  .map((f) => f.variable)
  .join(' ')
