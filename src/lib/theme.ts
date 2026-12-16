// The storefront theme as CSS (docs/ARCHITECTURE.md step 2): the «Тема сайту» global's choice (preset, own accent
// colour, colours by role, fonts, corner radius, button shape, grain) over the client's default preset (client.config `theme`) →
// one <style> the root layouts
// put in <head>. Its selectors (html:root, html[data-theme='dark']) outrank globals.css's :root, so a preset only
// lists what it changes. Pure: themes/presets, themes/fonts (variable names only), lib/features (client config).
import {
  BASE_FONTS,
  COLOR_ROLES,
  FONT_CHOICES,
  PRESETS,
  RADII,
  type FontKey,
  type PresetKey,
  type RadiusKey,
  type ThemePreset,
  type Tokens,
} from '@/themes/presets'
import { clientConfig } from '@/lib/features'
import { THEME_ATTRS } from '@/lib/themeAttrs'

export { THEME_ATTRS }

export type ThemeChoice = {
  preset?: string | null
  accent?: string | null
  radius?: string | null
  colors?: Partial<Record<string, string | null>> | null
  fonts?: { heading?: string | null; body?: string | null; accent?: string | null } | null
  buttons?: string | null
  headerLayout?: string | null
  cardStyle?: string | null
  productLayout?: string | null
  footerStyle?: string | null
  grain?: string | null
}

const isFont = (k: unknown): k is FontKey =>
  typeof k === 'string' && FONT_CHOICES.some((f) => f.key === k)

/** Dark text on a light colour, white on a dark one (WCAG relative luminance). */
export function inkOn(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.45 ? '#1a1a1a' : '#ffffff'
}

/** WCAG contrast of two #rrggbb colours (1–21). */
export function contrast(a: string, b: string) {
  const lum = (hex: string) => {
    const [r, g, bl] = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m)
  return (x + 0.05) / (y + 0.05)
}

const HEX = /^#[0-9a-f]{6}$/i
export const isHex = (v: string) => HEX.test(v.trim())

export function presetOf(choice: ThemeChoice | null | undefined): {
  key: PresetKey
  preset: ThemePreset
} {
  const pick = [choice?.preset, clientConfig.theme, 'bioharmony'].find(
    (k): k is PresetKey => !!k && k in PRESETS,
  )!
  return { key: pick, preset: PRESETS[pick] }
}

const block = (selector: string, vars: Tokens) => {
  const lines = Object.entries(vars).map(([k, v]) => `--${k}:${v};`)
  return lines.length ? `${selector}{${lines.join('')}}` : ''
}

// The sidebar set follows the main colours (shadcn's names, used by a few components)
const withSidebar = (t: Tokens): Tokens => {
  const map: Record<string, string> = {
    card: 'sidebar',
    foreground: 'sidebar-foreground',
    primary: 'sidebar-primary',
    'primary-foreground': 'sidebar-primary-foreground',
    secondary: 'sidebar-accent',
    'secondary-foreground': 'sidebar-accent-foreground',
    border: 'sidebar-border',
    ring: 'sidebar-ring',
  }
  const out = { ...t }
  for (const [from, to] of Object.entries(map)) if (t[from]) out[to] = t[from]
  return out
}

// An own accent colour: the buttons, links, rings and drawings; darker / lighter shades mixed by the browser
const accentTokens = (c: string, dark: boolean): Tokens =>
  dark
    ? {
        primary: `color-mix(in oklab, ${c} 80%, white)`,
        'primary-hover': `color-mix(in oklab, ${c} 60%, white)`,
        ring: `color-mix(in oklab, ${c} 60%, white)`,
        brand: `color-mix(in oklab, ${c} 80%, white)`,
        'brand-ink': `color-mix(in oklab, ${c} 60%, white)`,
        'accent-ink': `color-mix(in oklab, ${c} 60%, white)`,
        'chart-1': `color-mix(in oklab, ${c} 80%, white)`,
      }
    : {
        primary: c,
        'primary-hover': `color-mix(in oklab, ${c} 65%, black)`,
        ring: c,
        brand: c,
        'brand-ink': `color-mix(in oklab, ${c} 72%, black)`,
        'accent-ink': `color-mix(in oklab, ${c} 72%, black)`,
        'chart-1': c,
        'primary-foreground': inkOn(c),
      }

/** Layout variants as attributes of <html> (styled at the end of globals.css). */
export function themeAttrs(
  choice: ThemeChoice | null | undefined,
): Partial<Record<(typeof THEME_ATTRS)[number], string>> {
  return {
    ...(choice?.headerLayout === 'centered' ? { 'data-header': 'centered' } : {}),
    ...(choice?.cardStyle === 'framed' || choice?.cardStyle === 'centered'
      ? { 'data-card': choice.cardStyle }
      : {}),
    ...(choice?.productLayout === 'reverse' || choice?.productLayout === 'even'
      ? { 'data-product': choice.productLayout }
      : {}),
    ...(choice?.footerStyle === 'dark' ? { 'data-footer': 'dark' } : {}),
  }
}

/** The CSS for the theme choice (empty for the default preset with nothing overridden). */
// One-glyph «₴» faces (Inter cut, public/fonts, @font-face in globals.css) in front of the default faces: the sign is only
// in their latin-ext files (85 + 33 KB), which every page with a price downloaded for this one character
const HRYVNIA_SANS = '"BH Hryvnia", '
const HRYVNIA_HEADING = '"BH Hryvnia Heading", '

// Colours by role: each sets its CSS variables (themes/presets COLOR_ROLES)
function roleTokensOf(choice: ThemeChoice | null | undefined): Tokens {
  const out: Tokens = {}
  for (const r of COLOR_ROLES) {
    const v = choice?.colors?.[r.key]
    if (v && isHex(v)) for (const t of r.tokens) out[t] = v.trim()
  }
  return out
}

/** The light mode's main colours as plain hex (the share cards, app/og): background, text, heading, accent. A value
 * the theme writes as a CSS mix falls back to the preset's own. */
export function themeColors(choice: ThemeChoice | null | undefined) {
  const { preset } = presetOf(choice)
  const accent = choice?.accent && isHex(choice.accent) ? choice.accent.trim() : null
  const t: Tokens = {
    ...preset.light,
    ...(accent ? { primary: accent } : {}),
    ...roleTokensOf(choice),
  }
  const hex = (k: string, fallback: string) => (t[k] && isHex(t[k]) ? t[k].trim() : fallback)
  return {
    background: hex('background', '#ffffff'),
    foreground: hex('foreground', '#333333'),
    heading: hex('heading', hex('foreground', '#222222')),
    primary: hex('primary', '#2f6b3a'),
  }
}

export function themeCss(choice: ThemeChoice | null | undefined): string {
  const { preset } = presetOf(choice)
  const accent = choice?.accent && isHex(choice.accent) ? choice.accent.trim() : null
  const radius =
    choice?.radius && choice.radius in RADII
      ? RADII[choice.radius as RadiusKey].value
      : preset.radius
  const own = choice?.fonts ?? {}
  const base = preset.fonts ?? BASE_FONTS
  const fonts = {
    sans: isFont(own.body) ? own.body : base.sans,
    heading: isFont(own.heading) ? own.heading : base.heading,
    accent: isFont(own.accent) ? own.accent : base.accent,
  }
  // The default faces keep their one-glyph «₴» fonts in front (globals.css «BH Hryvnia»); other faces draw their own
  const fontsChanged =
    fonts.sans !== BASE_FONTS.sans ||
    fonts.heading !== BASE_FONTS.heading ||
    fonts.accent !== BASE_FONTS.accent
  const roleTokens = roleTokensOf(choice)
  const light: Tokens = {
    ...withSidebar({
      ...preset.light,
      ...(accent ? accentTokens(accent, false) : {}),
      ...roleTokens,
    }),
    ...(radius ? { radius } : {}),
    ...(choice?.buttons === 'pill'
      ? { 'btn-radius': '999px' }
      : choice?.buttons === 'square'
        ? { 'btn-radius': '0rem' }
        : {}),
    ...(fontsChanged
      ? {
          'font-sans-family': `${fonts.sans === BASE_FONTS.sans ? HRYVNIA_SANS : ''}var(${fontVarName(fonts.sans)})`,
          'font-heading-family': `${fonts.heading === BASE_FONTS.heading ? HRYVNIA_HEADING : ''}var(${fontVarName(fonts.heading)})`,
          'font-accent-family': `var(${fontVarName(fonts.accent)})`,
        }
      : {}),
  }
  const dark = withSidebar({ ...preset.dark, ...(accent ? accentTokens(accent, true) : {}) })
  const css = [block('html:root', light), block("html[data-theme='dark']", dark)]
  // No paper grain: the light page, bands and cards get flat colour
  const grain =
    choice?.grain === 'on' ? true : choice?.grain === 'off' ? false : preset.grain !== false
  if (!grain)
    css.push(
      "html:not([data-theme='dark']) body,html:not([data-theme='dark']) .sec--band,html:not([data-theme='dark']) .sec--card{background-image:none}",
    )
  return css.filter(Boolean).join('\n')
}

// Same rule as themes/fonts fontVar (kept here so this module doesn't import next/font)
const fontVarName = (key: string) => `--ff-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`
