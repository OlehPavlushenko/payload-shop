// The storefront theme as CSS (docs/ARCHITECTURE.md step 2): the «Тема сайту» global's choice (preset, own accent
// colour, corner radius) over the client's default preset (client.config `theme`) → one <style> the root layouts
// put in <head>. Its selectors (html:root, html[data-theme='dark']) outrank globals.css's :root, so a preset only
// lists what it changes. Pure: themes/presets, themes/fonts (variable names only), lib/features (client config).
import { PRESETS, RADII, type PresetKey, type RadiusKey, type ThemePreset, type Tokens } from '@/themes/presets'
import { clientConfig } from '@/lib/features'

export type ThemeChoice = { preset?: string | null; accent?: string | null; radius?: string | null }

const HEX = /^#[0-9a-f]{6}$/i
export const isHex = (v: string) => HEX.test(v.trim())

export function presetOf(choice: ThemeChoice | null | undefined): { key: PresetKey; preset: ThemePreset } {
  const pick = [choice?.preset, clientConfig.theme, 'bioharmony'].find((k): k is PresetKey => !!k && k in PRESETS)!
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
      }

/** The CSS for the theme choice (empty for the default preset with nothing overridden). */
export function themeCss(choice: ThemeChoice | null | undefined): string {
  const { preset } = presetOf(choice)
  const accent = choice?.accent && isHex(choice.accent) ? choice.accent.trim() : null
  const radius = choice?.radius && choice.radius in RADII ? RADII[choice.radius as RadiusKey].value : preset.radius
  const fonts = preset.fonts
  const light: Tokens = {
    ...withSidebar({ ...preset.light, ...(accent ? accentTokens(accent, false) : {}) }),
    ...(radius ? { radius } : {}),
    ...(fonts
      ? {
          'font-sans-family': `var(${fontVarName(fonts.sans)})`,
          'font-heading-family': `var(${fontVarName(fonts.heading)})`,
          'font-accent-family': `var(${fontVarName(fonts.accent)})`,
        }
      : {}),
  }
  const dark = withSidebar({ ...preset.dark, ...(accent ? accentTokens(accent, true) : {}) })
  const css = [block('html:root', light), block("html[data-theme='dark']", dark)]
  // No paper grain: the light page, bands and cards get flat colour
  if (preset.grain === false)
    css.push("html:not([data-theme='dark']) body,html:not([data-theme='dark']) .sec--band,html:not([data-theme='dark']) .sec--card{background-image:none}")
  return css.filter(Boolean).join('\n')
}

// Same rule as themes/fonts fontVar (kept here so this module doesn't import next/font)
const fontVarName = (key: string) => `--ff-${key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`
