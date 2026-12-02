// How the catalogue filters are set up (the «Фільтри каталогу» global, src/globals/CatalogFilters): which groups
// show and in what order, each group's look (checkboxes, chips, tiles with icons, toggles, stars, the price
// slider with a histogram), how many options show before «Показати ще», folded or not, whether its popular
// values go to the quick chips above the grid; and the shop-wide rules (options with no products greyed with «0»
// or hidden). Without a saved setup the defaults below apply. Plain TypeScript, shared by the server pages
// (components/catalog/CatalogView, app/(app)/search) and the storefront filters (components/filters).

export type FilterSource = 'price' | 'stock' | 'sale' | 'rating' | 'brand' | 'category' | 'form' | 'purpose' | 'features'
export type FilterDisplay = 'slider' | 'toggle' | 'checkbox' | 'chips' | 'tiles' | 'stars'

export type FilterGroupConfig = {
  source: FilterSource
  label: string
  display: FilterDisplay
  /** Options shown before «Показати ще». */
  initial: number
  collapsed: boolean
  /** Popular values of this group as chips above the grid. */
  quick: boolean
}

export type FilterConfig = {
  groups: FilterGroupConfig[]
  zero: 'grey' | 'hide'
  layout: 'sidebar'
}

export const SOURCES: { value: FilterSource; label: string; displays: FilterDisplay[] }[] = [
  { value: 'price', label: 'Ціна', displays: ['slider'] },
  { value: 'stock', label: 'В наявності', displays: ['toggle', 'checkbox'] },
  { value: 'sale', label: 'Зі знижкою', displays: ['toggle', 'checkbox'] },
  { value: 'rating', label: 'Рейтинг', displays: ['stars'] },
  { value: 'brand', label: 'Бренд', displays: ['checkbox', 'chips', 'tiles'] },
  { value: 'category', label: 'Категорія (пошук)', displays: ['checkbox', 'chips'] },
  { value: 'purpose', label: 'Для чого', displays: ['tiles', 'checkbox', 'chips'] },
  { value: 'form', label: 'Форма випуску', displays: ['checkbox', 'chips', 'tiles'] },
  { value: 'features', label: 'Особливості', displays: ['chips', 'checkbox'] },
]

export const DISPLAYS: { value: FilterDisplay; label: string }[] = [
  { value: 'checkbox', label: 'Чекбокси (список)' },
  { value: 'chips', label: 'Чіпи (плашки)' },
  { value: 'tiles', label: 'Плитки з іконкою / лого' },
  { value: 'toggle', label: 'Перемикач' },
  { value: 'stars', label: 'Зірки (один вибір)' },
  { value: 'slider', label: 'Повзунок з гістограмою' },
]

const g = (source: FilterSource, display: FilterDisplay, extra: Partial<FilterGroupConfig> = {}): FilterGroupConfig => ({
  source,
  label: SOURCES.find((s) => s.value === source)!.label.replace(' (пошук)', ''),
  display,
  initial: 6,
  collapsed: false,
  quick: false,
  ...extra,
})

export const DEFAULT_FILTERS: FilterConfig = {
  groups: [
    g('price', 'slider', { quick: true }),
    g('stock', 'toggle'),
    g('sale', 'toggle', { quick: true }),
    g('purpose', 'tiles', { quick: true }),
    g('brand', 'checkbox'),
    g('category', 'checkbox'),
    g('form', 'checkbox'),
    g('features', 'chips'),
    g('rating', 'stars', { collapsed: true }),
  ],
  zero: 'grey',
  layout: 'sidebar',
}

type Saved = {
  groups?: { source?: string | null; label?: string | null; display?: string | null; initial?: number | null; collapsed?: boolean | null; quick?: boolean | null; enabled?: boolean | null }[] | null
  zero?: string | null
} | null

/** The saved setup with gaps filled; an empty list means «use the defaults». A display the source can't use falls back to its first. */
export function resolveFilterConfig(saved: Saved | undefined): FilterConfig {
  const rows = saved?.groups ?? []
  if (!rows.length) return { ...DEFAULT_FILTERS, zero: saved?.zero === 'hide' ? 'hide' : 'grey' }
  const seen = new Set<string>()
  const groups: FilterGroupConfig[] = []
  for (const r of rows) {
    const src = SOURCES.find((s) => s.value === r.source)
    if (!src || r.enabled === false || seen.has(src.value)) continue
    seen.add(src.value)
    const def = DEFAULT_FILTERS.groups.find((d) => d.source === src.value)!
    const display = src.displays.includes(r.display as FilterDisplay) ? (r.display as FilterDisplay) : src.displays[0]
    groups.push({
      source: src.value,
      label: r.label?.trim() || def.label,
      display,
      initial: Math.max(2, Math.min(30, r.initial ?? def.initial)),
      collapsed: !!r.collapsed,
      quick: !!r.quick,
    })
  }
  return { groups, zero: saved?.zero === 'hide' ? 'hide' : 'grey', layout: 'sidebar' }
}
