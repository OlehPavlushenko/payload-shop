// Theme presets (docs/ARCHITECTURE.md step 2): the storefront's colours, fonts, corner radius and paper grain as
// data. «bioharmony» is the default and adds nothing (src/app/(app)/globals.css holds its values); another preset
// lists only what it changes. The «Тема сайту» global picks a preset and may override the accent colour and the
// radius; lib/theme turns the choice into CSS variables. Fonts are keys of src/themes/fonts. Plain data.
export type FontKey =
  | 'inter'
  | 'archivo'
  | 'cormorant'
  | 'manrope'
  | 'lora'
  | 'loraItalic'
  | 'montserrat'
  | 'rubik'
  | 'nunito'
  | 'playfair'
  | 'playfairItalic'
  | 'unbounded'
  | 'ptSerif'
  | 'comfortaa'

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

/** Fonts the owner may pick in the theme editor (all with Cyrillic), by what they suit. */
export const FONT_CHOICES: {
  key: FontKey
  label: string
  roles: ('heading' | 'body' | 'accent')[]
}[] = [
  { key: 'inter', label: 'Inter — нейтральний, дуже читабельний', roles: ['body', 'heading'] },
  { key: 'manrope', label: 'Manrope — сучасний, округлий', roles: ['body', 'heading'] },
  { key: 'montserrat', label: 'Montserrat — геометричний, впевнений', roles: ['body', 'heading'] },
  { key: 'rubik', label: 'Rubik — мʼякий, дружній', roles: ['body', 'heading'] },
  { key: 'nunito', label: 'Nunito — заокруглений, легкий', roles: ['body', 'heading'] },
  {
    key: 'archivo',
    label: 'Archivo — щільний для заголовків (кирилиця — Arial)',
    roles: ['heading'],
  },
  { key: 'unbounded', label: 'Unbounded — широкий, сміливий', roles: ['heading'] },
  { key: 'comfortaa', label: 'Comfortaa — круглий, легковажний', roles: ['heading'] },
  { key: 'lora', label: 'Lora — з засічками, теплий', roles: ['heading', 'body'] },
  { key: 'playfair', label: 'Playfair Display — з засічками, елегантний', roles: ['heading'] },
  { key: 'ptSerif', label: 'PT Serif — з засічками, класичний', roles: ['heading', 'body'] },
  { key: 'cormorant', label: 'Cormorant Garamond курсив — каліграфічний', roles: ['accent'] },
  { key: 'loraItalic', label: 'Lora курсив', roles: ['accent'] },
  { key: 'playfairItalic', label: 'Playfair Display курсив', roles: ['accent'] },
]

/** The shop's default fonts (globals.css) for the presets that don't name their own. */
export const BASE_FONTS: { sans: FontKey; heading: FontKey; accent: FontKey } = {
  sans: 'inter',
  heading: 'archivo',
  accent: 'cormorant',
}

/** Colours the owner may change one by one, with the CSS variables each one sets. */
export const COLOR_ROLES = [
  { key: 'background', label: 'Фон сторінки', tokens: ['background'] },
  {
    key: 'band',
    label: 'Фон смуг і шапок розділів',
    tokens: ['cream', 'muted', 'secondary', 'accent'],
  },
  { key: 'card', label: 'Картки й вікна', tokens: ['card', 'popover'] },
  { key: 'text', label: 'Текст', tokens: ['foreground', 'card-foreground', 'popover-foreground'] },
  {
    key: 'heading',
    label: 'Заголовки',
    tokens: ['heading', 'secondary-foreground', 'accent-foreground'],
  },
  { key: 'muted', label: 'Другорядний текст', tokens: ['muted-foreground'] },
  { key: 'border', label: 'Лінії й рамки', tokens: ['border', 'input'] },
  { key: 'cta', label: 'Кнопка оформлення замовлення', tokens: ['cta'] },
  { key: 'sale', label: 'Знижка й стара ціна', tokens: ['sale'] },
  { key: 'ink', label: 'Темні панелі', tokens: ['ink'] },
] as const

export type ColorRole = (typeof COLOR_ROLES)[number]['key']

/** The light colours of the default look (same as globals.css :root), shown when a role isn't set. */
export const BASE_COLORS: Record<ColorRole | 'accent', string> = {
  background: '#ffffff',
  band: '#f5f4ef',
  card: '#ffffff',
  text: '#33403f',
  heading: '#1f3320',
  muted: '#5c685a',
  border: '#e3e8df',
  cta: '#bc4749',
  sale: '#bc4749',
  ink: '#1c2a1d',
  accent: '#507b49',
}

/** A preset's value for a role (its first token), else the base one. */
export function presetColor(preset: ThemePreset, role: ColorRole | 'accent'): string {
  if (role === 'accent') return preset.light.primary ?? BASE_COLORS.accent
  const r = COLOR_ROLES.find((c) => c.key === role)!
  const v = preset.light[r.tokens[0]]
  return v && /^#[0-9a-f]{6}$/i.test(v) ? v : BASE_COLORS[role]
}
