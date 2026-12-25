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
  // Lemika (toys): the logo's own colours — sky blue, candy pink, chocolate brown for the text
  lemika: {
    label: 'Дитячий (блакитний)',
    text: 'Білий фон із небесними смугами, синій акцент, рожеві кнопки замовлення, заокруглений Nunito, великі заокруглення.',
    swatches: ['#eaf2ff', '#ffffff', '#2f69c8', '#4a2b20'],
    light: {
      background: '#ffffff',
      foreground: '#5a443b',
      heading: '#4a2b20',
      card: '#ffffff',
      'card-foreground': '#5a443b',
      popover: '#ffffff',
      'popover-foreground': '#5a443b',
      primary: '#2f69c8',
      'primary-hover': '#234f99',
      'primary-foreground': '#ffffff',
      secondary: '#e6f0ff',
      'secondary-foreground': '#4a2b20',
      muted: '#f3f8ff',
      'muted-foreground': '#74594e',
      accent: '#e6f0ff',
      'accent-foreground': '#4a2b20',
      sale: '#c72c66',
      border: '#dbe6f7',
      input: '#c9d9f1',
      ring: '#2f69c8',
      'chart-1': '#2f69c8',
      'chart-2': '#c72c66',
      'chart-3': '#f5b52e',
      'chart-4': '#7fb866',
      brand: '#4f8ae0',
      'brand-ink': '#24539f',
      'accent-ink': '#c72c66',
      ink: '#3d2319',
      cream: '#f3f8ff',
      cta: '#c72c66',
      // The accent word of a heading: the same rounded face in pink, not an italic serif (globals.css .accent)
      'accent-style': 'normal',
      'accent-weight': '800',
      'accent-size': '1em',
      'title-weight': '800',
      'heading-weight': '800',
      'hero-tablet': '3/2',
      'hero-photo-radius': 'var(--radius)',
      'promo-from': '#d94a80',
      'promo-to': '#b3225a',
      'promo-gold': '#ffd36b',
      'promo-glow': '#c72c66',
      'promo-sheet': '#4e3024',
      'promo-soft': '#ffd3e2',
      'promo-leaf': '#4f8ae0',
    },
    dark: {
      background: '#14181f',
      foreground: '#d5dae3',
      heading: '#f5f7fb',
      card: '#1c222c',
      'card-foreground': '#d5dae3',
      popover: '#1c222c',
      'popover-foreground': '#d5dae3',
      primary: '#86b2f5',
      'primary-hover': '#abcaf8',
      'primary-foreground': '#14181f',
      secondary: '#26303e',
      'secondary-foreground': '#eaf0f8',
      muted: '#202733',
      'muted-foreground': '#a0a9b8',
      accent: '#26303e',
      'accent-foreground': '#eaf0f8',
      sale: '#f58bb0',
      border: '#2c3645',
      input: '#394557',
      ring: '#abcaf8',
      'chart-1': '#86b2f5',
      'chart-4': '#a8d48f',
      brand: '#86b2f5',
      'brand-ink': '#abcaf8',
      'accent-ink': '#f58bb0',
    },
    radius: '1.25rem',
    fonts: { sans: 'nunito', heading: 'nunito', accent: 'nunito' },
    grain: false,
  },
} satisfies Record<string, ThemePreset>

export type PresetKey = keyof typeof PRESETS

export const RADII = {
  none: { label: 'Прямі', value: '0rem' },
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
  { key: 'cta', label: 'Кнопка оформлення', tokens: ['cta'] },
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
