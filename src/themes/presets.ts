// Theme presets (docs/ARCHITECTURE.md step 2): the storefront's colours, fonts, corner radius and paper grain as
// data. «bioharmony» is the default and adds nothing (src/app/(app)/globals.css holds its values); another preset
// lists only what it changes. The «Тема сайту» global picks a preset and may override the accent colour and the
// radius; lib/theme turns the choice into CSS variables. Fonts are keys of src/themes/fonts. Plain data.
export type FontKey = 'inter' | 'archivo' | 'cormorant' | 'manrope' | 'lora' | 'loraItalic'

/** CSS variables without the «--» (background, primary, …), for the light and the dark mode. */
export type Tokens = Record<string, string>

export type ThemePreset = {
  label: string
  text: string
  /** Small swatches for the admin: background, surface, accent, text. */
  swatches: [string, string, string, string]
  light: Tokens
  dark: Tokens
  radius?: string
  fonts?: { sans: FontKey; heading: FontKey; accent: FontKey }
  /** The paper grain on light backgrounds (on unless false). */
  grain?: boolean
}

export const PRESETS = {
  bioharmony: {
    label: 'Природний (зелений)',
    text: 'Теплий світлий фон, зелений акцент, заголовки Archivo, текст Inter, папірна текстура.',
    swatches: ['#f5f4ef', '#ffffff', '#507b49', '#1f3320'],
    light: {},
    dark: {},
  },
  clay: {
    label: 'Теракота',
    text: 'Кремовий фон, теракотовий акцент, заголовки з засічками Lora, текст Manrope, менші заокруглення, без текстури.',
    swatches: ['#fbf8f4', '#ffffff', '#b5532c', '#2a1d17'],
    light: {
      background: '#fbf8f4',
      foreground: '#3d3430',
      heading: '#2a1d17',
      card: '#ffffff',
      'card-foreground': '#3d3430',
      popover: '#ffffff',
      'popover-foreground': '#3d3430',
      primary: '#b5532c',
      'primary-hover': '#7f3519',
      'primary-foreground': '#ffffff',
      secondary: '#f3e6da',
      'secondary-foreground': '#2a1d17',
      muted: '#f7f1ea',
      'muted-foreground': '#6f625a',
      accent: '#f3e6da',
      'accent-foreground': '#2a1d17',
      sale: '#a8323a',
      border: '#ece1d6',
      input: '#e2d4c6',
      ring: '#b5532c',
      'chart-1': '#b5532c',
      'chart-4': '#7f3519',
      brand: '#b5532c',
      'brand-ink': '#7f3519',
      'accent-ink': '#7f3519',
      ink: '#2a1d17',
      cream: '#fbf3ea',
      // The order buttons in deep espresso: the crimson next to terracotta read as a mistake
      cta: '#3b2a22',
    },
    dark: {
      background: '#1a1411',
      foreground: '#d9cdc4',
      heading: '#f7efe9',
      card: '#241c18',
      'card-foreground': '#d9cdc4',
      popover: '#241c18',
      'popover-foreground': '#d9cdc4',
      primary: '#d9774e',
      'primary-hover': '#eb9a76',
      'primary-foreground': '#1a1411',
      secondary: '#33271f',
      'secondary-foreground': '#f1e5dc',
      muted: '#2a201b',
      'muted-foreground': '#a8998e',
      accent: '#33271f',
      'accent-foreground': '#f1e5dc',
      sale: '#e88a8f',
      border: '#3a2d25',
      input: '#46372d',
      ring: '#eb9a76',
      'chart-1': '#d9774e',
      'chart-4': '#eb9a76',
      brand: '#d9774e',
      'brand-ink': '#eb9a76',
      'accent-ink': '#eb9a76',
    },
    radius: '0.375rem',
    fonts: { sans: 'manrope', heading: 'lora', accent: 'loraItalic' },
    grain: false,
  },
} satisfies Record<string, ThemePreset>

export type PresetKey = keyof typeof PRESETS

export const RADII = {
  none: { label: 'Прямі кути', value: '0rem' },
  small: { label: 'Малі', value: '0.375rem' },
  medium: { label: 'Середні', value: '0.75rem' },
  large: { label: 'Великі', value: '1.25rem' },
} as const

export type RadiusKey = keyof typeof RADII
