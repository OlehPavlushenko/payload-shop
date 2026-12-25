// How the catalogue filters are set up (the «Фільтри каталогу» global, src/globals/CatalogFilters): which groups
// show and in what order, each group's look (checkboxes, chips, tiles with icons, toggles, stars, the price
// slider with a histogram), how many options show before «Показати ще», folded or not, whether its popular
// values go to the quick chips above the grid; and the shop-wide rules (options with no products greyed with «0»
// or hidden; on desktops a left column or a bar above the grid). Without a saved setup the defaults below apply. Plain TypeScript, shared by the server pages
// (components/catalog/CatalogView, app/(app)/search) and the storefront filters (components/filters).
import { FILTER_LABELS } from './productFilters'

export type FilterSource =
  | 'price'
  | 'stock'
  | 'sale'
  | 'rating'
  | 'brand'
  | 'category'
  | 'form'
  | 'purpose'
  | 'features'
  | 'variant'
export type FilterDisplay =
  'slider' | 'toggle' | 'checkbox' | 'chips' | 'tiles' | 'stars' | 'swatches'

export type FilterGroupConfig = {
  source: FilterSource
  label: string
  display: FilterDisplay
  /** Options shown before «Показати ще». */
  initial: number
  collapsed: boolean
  /** Popular values of this group as chips above the grid. */
  quick: boolean
  /** «Варіант товару»: the variant type's name (kolir, rozmir…). */
  variantType?: string
}

export type FilterConfig = {
  groups: FilterGroupConfig[]
  zero: 'grey' | 'hide'
  /** Desktop: the left column, or a bar of dropdowns above a full-width grid («рядок зверху»). */
  layout: 'sidebar' | 'top'
}

export const SOURCES: { value: FilterSource; label: string; displays: FilterDisplay[] }[] = [
  { value: 'price', label: 'Ціна', displays: ['slider'] },
  { value: 'stock', label: 'В наявності', displays: ['toggle', 'checkbox'] },
  { value: 'sale', label: 'Зі знижкою', displays: ['toggle', 'checkbox'] },
  { value: 'rating', label: 'Рейтинг', displays: ['stars'] },
  { value: 'brand', label: 'Бренд', displays: ['checkbox', 'chips', 'tiles'] },
  { value: 'category', label: 'Категорія (пошук)', displays: ['checkbox', 'chips'] },
  { value: 'purpose', label: FILTER_LABELS.purpose, displays: ['tiles', 'checkbox', 'chips'] },
  { value: 'form', label: FILTER_LABELS.form, displays: ['checkbox', 'chips', 'tiles'] },
  { value: 'features', label: FILTER_LABELS.features, displays: ['chips', 'checkbox'] },
  {
    value: 'variant',
    label: 'Варіант товару (колір, розмір…)',
    displays: ['swatches', 'chips', 'checkbox'],
  },
]

export const DISPLAYS: { value: FilterDisplay; label: string }[] = [
  { value: 'checkbox', label: 'Чекбокси (список)' },
  { value: 'chips', label: 'Чіпи (плашки)' },
  { value: 'tiles', label: 'Плитки з іконкою / лого' },
  { value: 'toggle', label: 'Перемикач' },
  { value: 'stars', label: 'Зірки (один вибір)' },
  { value: 'slider', label: 'Повзунок з гістограмою' },
  { value: 'swatches', label: 'Кружечки кольорів (свотчі)' },
]

const g = (
  source: FilterSource,
  display: FilterDisplay,
  extra: Partial<FilterGroupConfig> = {},
): FilterGroupConfig => ({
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
    g('brand', 'tiles'),
    g('category', 'checkbox'),
    g('form', 'checkbox'),
    g('features', 'chips'),
    g('rating', 'stars', { collapsed: true }),
  ],
  zero: 'grey',
  layout: 'sidebar',
}

type Saved = {
  groups?:
    | {
        source?: string | null
        label?: string | null
        display?: string | null
        initial?: number | null
        collapsed?: boolean | null
        quick?: boolean | null
        enabled?: boolean | null
        variantType?: string | null
      }[]
    | null
  zero?: string | null
  layout?: string | null
} | null

/** A group's key: its source, or «variant:<type>» (several variant groups can live side by side). */
export const groupKey = (g: { source: string; variantType?: string }) =>
  g.source === 'variant' ? `variant:${g.variantType ?? ''}` : g.source

/** The saved setup with gaps filled; an empty list means «use the defaults» (plus one group per variant type
 * found: colours as swatches, the rest as chips). A display the source can't use falls back to its first. */
export function resolveFilterConfig(
  saved: Saved | undefined,
  variantTypes: { name: string; label: string; colour: boolean }[] = [],
): FilterConfig {
  const rows = saved?.groups ?? []
  const zero = saved?.zero === 'hide' ? 'hide' : 'grey'
  const layout = saved?.layout === 'top' ? 'top' : 'sidebar'
  if (!rows.length) {
    const auto = variantTypes.map((t) =>
      g('variant', t.colour ? 'swatches' : 'chips', { label: t.label, variantType: t.name }),
    )
    const groups = [...DEFAULT_FILTERS.groups]
    groups.splice(
      groups.findIndex((x) => x.source === 'brand'),
      0,
      ...auto,
    )
    return { ...DEFAULT_FILTERS, groups, zero, layout }
  }
  const seen = new Set<string>()
  const groups: FilterGroupConfig[] = []
  for (const r of rows) {
    const src = SOURCES.find((s) => s.value === r.source)
    if (!src || r.enabled === false) continue
    if (src.value === 'variant' && !r.variantType) continue
    const key = groupKey({ source: src.value, variantType: r.variantType ?? undefined })
    if (seen.has(key)) continue
    seen.add(key)
    const def = DEFAULT_FILTERS.groups.find((d) => d.source === src.value)
    const typeLabel = variantTypes.find((t) => t.name === r.variantType)?.label
    const display = src.displays.includes(r.display as FilterDisplay)
      ? (r.display as FilterDisplay)
      : src.displays[0]
    groups.push({
      source: src.value,
      label: r.label?.trim() || typeLabel || def?.label || src.label,
      display,
      initial: Math.max(2, Math.min(30, r.initial ?? def?.initial ?? 6)),
      collapsed: !!r.collapsed,
      quick: !!r.quick,
      ...(src.value === 'variant' ? { variantType: r.variantType ?? undefined } : {}),
    })
  }
  return { groups, zero, layout }
}
