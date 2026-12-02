// Product filters shared by the shop/category page and the search page: the filter fields on Products
// (form, purpose, features — admin-editable, auto-filled by the Shopify import from title/type/description),
// plus brand (brand categories), price range, availability, «зі знижкою» (an old price) and rating; the search
// page adds its own «Категорія» (?category=, kept in the selection but filtered by the page itself). One place
// defines the options and labels, reads them from the URL
// (?form=capsules&purpose=immunity&purpose=detox&brand=biox&min=200&max=900&stock=1&sale=1&rating=4&opt=kolir:chornyi),
// builds the Payload `where`, and counts how many products each option would show (facet counts).
// Plain TypeScript; used by src/collections/Products (field options), scripts/import-shopify.ts (auto-fill)
// and the storefront filter UI.
import type { Where } from 'payload'

export type Option = { value: string; label: string; /** A logo (brands). */ image?: string }

export const FORM_OPTIONS: Option[] = [
  { value: 'capsules', label: 'Капсули' },
  { value: 'powder', label: 'Порошок' },
  { value: 'sachets', label: 'Саше / стіки' },
  { value: 'liquid', label: 'Рідина / краплі' },
  { value: 'cream', label: 'Крем' },
  { value: 'gel', label: 'Гель / мус' },
  { value: 'scrub', label: 'Скраб / пілінг' },
  { value: 'spray', label: 'Спрей' },
  { value: 'paste', label: 'Зубна паста' },
  { value: 'grains', label: 'Пророщені зерна' },
  { value: 'set', label: 'Набір / програма' },
  { value: 'other', label: 'Інше' },
]

export const PURPOSE_OPTIONS: Option[] = [
  { value: 'immunity', label: 'Імунітет' },
  { value: 'detox', label: 'Детокс і очищення' },
  { value: 'energy', label: 'Енергія' },
  { value: 'digestion', label: 'Травлення' },
  { value: 'weight', label: 'Контроль ваги' },
  { value: 'calm', label: 'Сон і нерви' },
  { value: 'brain', label: 'Памʼять і мозок' },
  { value: 'heart', label: 'Серце і судини' },
  { value: 'men', label: 'Чоловіче здоровʼя' },
  { value: 'skin', label: 'Краса шкіри' },
  { value: 'antiage', label: 'Anti-age' },
  { value: 'body', label: 'Догляд за тілом' },
  { value: 'teeth', label: 'Зуби' },
  { value: 'cleaning', label: 'Прибирання' },
  { value: 'laundry', label: 'Прання' },
  { value: 'kitchen', label: 'Кухня' },
]

export const FEATURE_OPTIONS: Option[] = [
  { value: 'sugar-free', label: 'Без цукру' },
  { value: 'vegan', label: 'Рослинний склад' },
  { value: 'gluten-free', label: 'Без глютену' },
  { value: 'no-sls', label: 'Без SLS і парабенів' },
  { value: 'eco', label: 'Еко-засіб' },
  { value: 'kids', label: 'Для дітей' },
  { value: 'gift', label: 'Подарунковий набір' },
]

/** BioHarmony's brand collections: the import marks them kind «brand»; the storefront reads the kind (lib/categoryTree). */
export const BRAND_CATEGORIES = ['choice-phyto', 'green-max', 'dobra-izha', 'pro-healthy', 'white-mandarin', 'biox']

// ── Auto-fill for the import: rules over «title · product type · categories · description» ─────────────
type Rule = [RegExp, string]
const FORM_RULES: Rule[] = [
  [/набір|box|програм|start box|festive/i, 'set'],
  [/зубн[аі] паст/i, 'paste'],
  [/пророщен/i, 'grains'],
  [/скраб|пілінг/i, 'scrub'],
  [/спрей|розпилювач/i, 'spray'],
  [/крем/i, 'cream'],
  [/гель|мус|мило/i, 'gel'],
  [/стік|саше/i, 'sachets'],
  [/краплі|рідк|засіб для (посуду|ванної|миття)|знежирювач|засіб від/i, 'liquid'],
  [/порош|коктейль|protein|суперфуд|formula|norm|collagen/i, 'powder'],
  [/капсул|фітокомплекс|chitosan|omega|melanin|germicid|balance|intellect|forward|sabal|sanclean|immune|macrosorb|anti-age code/i, 'capsules'],
]
const PURPOSE_RULES: Rule[] = [
  [/імун|immune/i, 'immunity'],
  [/детокс|detox|очищен|сорбент|macrosorb|chitosan|антипаразит|norm|нирок|sanclean/i, 'detox'],
  [/енергі|forward|хлорофіл|green formula|суперфуд/i, 'energy'],
  [/кишків|травлен|мікрофлор|germicid|norm,/i, 'digestion'],
  [/протеїн|protein|slim|вага/i, 'weight'],
  [/заспок|balance|сон|нерв/i, 'calm'],
  [/мозк|intellect|памʼят|пам'ят/i, 'brain'],
  [/серц|омега|omega/i, 'heart'],
  [/чоловіч|sabal|forward/i, 'men'],
  [/крем|обличч|мус|beauty|algae|peptides|колаген|collagen/i, 'skin'],
  [/anti-age|age control|колаген|collagen|melanin/i, 'antiage'],
  [/тіла|душу|скраб|пілінг|мило/i, 'body'],
  [/зубн/i, 'teeth'],
  [/ванн|цвіл|total clean|прибиран|знежирювач/i, 'cleaning'],
  [/прання|плям|порошок для/i, 'laundry'],
  [/посуд|кухн|овоч|нагар/i, 'kitchen'],
]
const FEATURE_RULES: Rule[] = [
  [/без цукру|sugar free|protein/i, 'sugar-free'],
  [/рослинн|пророщен|суперфуд|фіто|водорост|хлорофіл/i, 'vegan'],
  [/без глютену|gluten/i, 'gluten-free'],
  [/без sls|парабен|еко-|натуральн.* косметик|white mandarin/i, 'no-sls'],
  [/еко-|green max/i, 'eco'],
  [/дитяч|дітей/i, 'kids'],
  [/набір|box|festive|святков/i, 'gift'],
]

const matchAll = (rules: Rule[], text: string) => [...new Set(rules.filter(([re]) => re.test(text)).map(([, v]) => v))]

/**
 * Filter values guessed from a product's texts; an admin can correct them. Form and purpose come from the
 * short texts only (title, product type, category titles): long descriptions mention «очищення», «ванна»…
 * in passing and would tag everything. Features may also use the description (e.g. «без цукру»).
 */
export function guessFilters(short: string, long = '') {
  return {
    form: matchAll(FORM_RULES, short)[0] ?? 'other',
    purpose: matchAll(PURPOSE_RULES, short),
    features: matchAll(FEATURE_RULES, short + " · " + long),
  }
}

// ── URL ⇄ selection ⇄ Payload where ───────────────────────────────────────────────────────────────────
export type FilterSelection = {
  form: string[]
  purpose: string[]
  features: string[]
  brand: string[]
  min?: number
  max?: number
  inStock: boolean
  /** Only products with an old (crossed-out) price. */
  sale: boolean
  /** Minimum average rating (4 = «4★ і вище»). */
  rating?: number
  /** Search page only: non-brand category slugs (the catalog has the category in its path). */
  category: string[]
  /** Variant option values «type:value» (?opt=kolir:chornyi): OR within a type, AND across types. */
  opt: string[]
}

type Params = Record<string, string | string[] | undefined>
const many = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []).filter(Boolean)
const valid = (list: string[], options: Option[]) => list.filter((v) => options.some((o) => o.value === v))
const uah = (v: string | string[] | undefined) => {
  const n = Number(Array.isArray(v) ? v[0] : v)
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : undefined
}

export function readFilters(params: Params): FilterSelection {
  return {
    form: valid(many(params.form), FORM_OPTIONS),
    purpose: valid(many(params.purpose), PURPOSE_OPTIONS),
    features: valid(many(params.features), FEATURE_OPTIONS),
    // Brand slugs as typed; unknown ones match nothing
    brand: many(params.brand).filter((b) => /^[a-z0-9-]{1,80}$/.test(b)),
    min: uah(params.min),
    max: uah(params.max),
    inStock: params.stock === '1',
    sale: params.sale === '1',
    rating: params.rating === '4' ? 4 : params.rating === '3' ? 3 : undefined,
    category: [],
    opt: many(params.opt).filter((o) => /^[a-z0-9-]{1,60}:[a-z0-9-]{1,80}$/.test(o)),
  }
}

export const activeFilterCount = (s: FilterSelection) =>
  s.form.length +
  s.purpose.length +
  s.features.length +
  s.brand.length +
  s.category.length +
  s.opt.length +
  (s.min != null || s.max != null ? 1 : 0) +
  (s.inStock ? 1 : 0) +
  (s.sale ? 1 : 0) +
  (s.rating ? 1 : 0)

/**
 * Payload conditions for a selection. Within a group the options combine with OR, groups combine with AND.
 * Prices are UAH in the URL, kopecks in the DB. «In stock» covers simple products (inventory > 0); products
 * with variants are treated as available.
 * Brands are categories too, and a second «categories contains» next to the page's own category shares one
 * join in Payload's SQL (no row is both ids → nothing found), so the caller resolves the brand choice to
 * product ids from its product list (brandProductIds: the products having any chosen brand).
 */
export function filtersWhere(s: FilterSelection, brandProductIds: number[], optProductIds: number[] = []): Where[] {
  const and: Where[] = []
  if (s.form.length) and.push({ form: { in: s.form } })
  if (s.purpose.length) and.push({ or: s.purpose.map((p) => ({ purpose: { contains: p } })) })
  if (s.features.length) and.push({ or: s.features.map((f) => ({ features: { contains: f } })) })
  if (s.brand.length) and.push({ id: { in: brandProductIds.length ? brandProductIds : [-1] } })
  if (s.min != null) and.push({ priceInUAH: { greater_than_equal: s.min * 100 } })
  if (s.max != null) and.push({ priceInUAH: { less_than_equal: s.max * 100 } })
  if (s.inStock) and.push({ or: [{ enableVariants: { equals: true } }, { inventory: { greater_than: 0 } }] })
  // The old price is set only while a product is discounted (the card shows it crossed out when it is higher)
  if (s.sale) and.push({ compareAtPriceInUAH: { greater_than: 0 } })
  if (s.rating) and.push({ ratingAvg: { greater_than_equal: s.rating } })
  // Variant choices are resolved by the page to product ids (lib/variantFacets), like brands
  if (s.opt.length) and.push({ id: { in: optProductIds.length ? optProductIds : [-1] } })
  return and
}

/** Counts per option over a list of products already narrowed by everything except that group (for the UI). */
export function facetCounts(
  products: { form?: string | null; purpose?: string[] | null; features?: string[] | null }[],
) {
  const count = (pick: (p: (typeof products)[number]) => string[]) => {
    const m = new Map<string, number>()
    for (const p of products) for (const v of pick(p)) m.set(v, (m.get(v) ?? 0) + 1)
    return m
  }
  return {
    form: count((p) => (p.form ? [p.form] : [])),
    purpose: count((p) => p.purpose ?? []),
    features: count((p) => p.features ?? []),
  }
}
