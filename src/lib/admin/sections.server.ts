// The sections of a page or a category landing as the admin lists them (A/B tests' section picker, the theme editor's
// page builder): block id, type, the block's Ukrainian name from its config (labels.singular) and a short title from
// its own fields (blockName, heading, title…; «*accent*» marks dropped). Reads the latest draft of a page.
// blockCatalog: the blocks a layout can take (name, preview picture, and the fields the page builder edits in place —
// text, textarea, number, checkbox, select, a photo from Media, a link to products / categories / forms (one or many),
// and lists of rows (slides, cards) with such fields inside; at the block's top level, in its rows and collapsibles,
// never conditional, hidden or read-only ones; rich text stays in «Усі поля»),
// its group in the chooser («Перший екран», «Товари»…, by slug; a new block lands in «Інше» until it is named here),
// and `legacy` for the website template's blocks our own ones replace (the chooser hides them; pages using them keep
// working and their rows keep their names).
// Uses the Payload Local API and the collections' field configs.
import type { Block, Field, Payload } from 'payload'

export type SectionRow = { id: string; type: string; label: string; title: string }
export type SectionsOwner = { collection: 'pages' | 'categories'; id: number }

/** blockType → «Слайдер на весь екран» from the collection's `layout` blocks field (in tabs, rows, groups too). */
export function blockLabels(
  payload: Payload,
  collection: 'pages' | 'categories',
): Record<string, string> {
  const out: Record<string, string> = {}
  const walk = (fields: Field[]) => {
    for (const f of fields) {
      if (f.type === 'blocks' && 'name' in f && f.name === 'layout') {
        for (const b of (f.blocks ?? []) as Block[]) {
          const l = b.labels?.singular
          out[b.slug] =
            typeof l === 'string'
              ? l
              : (l && typeof l === 'object'
                  ? ((l as Record<string, string>).uk ?? Object.values(l)[0])
                  : null) || b.slug
        }
      }
      if ('fields' in f && Array.isArray(f.fields)) walk(f.fields as Field[])
      if (f.type === 'tabs') for (const t of f.tabs) walk(t.fields)
    }
  }
  walk(payload.collections[collection].config.fields)
  return out
}

const labelOf = (l: unknown, fallback: string): string =>
  typeof l === 'string'
    ? l
    : l && typeof l === 'object'
      ? ((l as Record<string, string>).uk ??
        Object.values(l as Record<string, string>)[0] ??
        fallback)
      : fallback

export type QuickField = {
  name: string
  label: string
  type: 'text' | 'textarea' | 'number' | 'checkbox' | 'select' | 'upload' | 'relationship' | 'array'
  /** The field's admin description: one line under it */
  hint?: string
  required?: boolean
  options?: { value: string; label: string }[]
  /** upload / relationship: the collection; relationship: one or many, and its title field */
  relationTo?: string
  hasMany?: boolean
  titleField?: string
  /** array: its row fields, a row's name («Слайд»), row limits */
  fields?: QuickField[]
  rowLabel?: string
  minRows?: number
  maxRows?: number
}
export type BlockInfo = {
  slug: string
  label: string
  image: string | null
  fields: QuickField[]
  /** The chooser's group heading */
  group: string
  /** A template block our own one replaces: not offered for new sections */
  legacy?: boolean
}

// The Payload website template's blocks, twins of ours (UX audit 2026-12-16): «Текстовий блок» = «Текст»,
// «Медіаблок» = «Фото / відео з текстом», the second «Список товарів» (archive) = productList, «Карусель» /
// «Сітка з трьох товарів» = «Список товарів», «Банер» = «Заклик до дії» / the hero, «Форма» = «Контакти»
const LEGACY_BLOCKS = new Set([
  'content',
  'mediaBlock',
  'archive',
  'carousel',
  'threeItemGrid',
  'banner',
  'formBlock',
])

// The chooser's groups, in its order; a block not listed here goes to «Інше» (last)
const GROUPS: [string, string[]][] = [
  ['Перший екран', ['pageHeader', 'heroSlider', 'offerHero', 'stories', 'trustBar']],
  [
    'Товари',
    [
      'productList',
      'catalogGrid',
      'forYou',
      'saleProducts',
      'bundleTeaser',
      'quizTeaser',
      'brands',
      'categoryTiles',
    ],
  ],
  [
    'Текст і фото',
    ['richTextBlock', 'imageText', 'imageFeatures', 'promoGrid', 'beforeAfter', 'shortVideos'],
  ],
  [
    'Цифри й порівняння',
    ['stats', 'timeline', 'comparison', 'savingsCalc', 'selfCheck', 'fitCheck'],
  ],
  ['Довіра', ['reviewsWall', 'faq', 'postsList']],
  ['Заявки й контакти', ['cta', 'leadForm', 'contact', 'invite']],
  ['Партнерство', ['formats', 'ladder', 'mentor']],
  ['Навігація', ['categoryList', 'categoryIndex']],
]
const GROUP_ORDER = [...GROUPS.map(([g]) => g), 'Інше']
const groupOf = (slug: string) => GROUPS.find(([, s]) => s.includes(slug))?.[0] ?? 'Інше'

const TOP_FIELDS = 12

function quickFields(payload: Payload, fields: Field[], out: QuickField[] = []): QuickField[] {
  for (const f of fields) {
    if (out.length >= TOP_FIELDS) break
    const admin = (
      f as {
        admin?: { hidden?: boolean; condition?: unknown; readOnly?: boolean; description?: unknown }
      }
    ).admin
    if (admin?.hidden || admin?.condition || admin?.readOnly) continue
    if (f.type === 'row' || (f.type === 'collapsible' && !('name' in f))) {
      quickFields(payload, f.fields, out)
      continue
    }
    if (!('name' in f) || f.name === 'blockName') continue
    const name = String(f.name)
    const base = {
      name,
      label: labelOf('label' in f ? f.label : undefined, name),
      ...(typeof admin?.description === 'string' ? { hint: admin.description } : {}),
      ...('required' in f && f.required ? { required: true } : {}),
    }
    if (
      f.type === 'text' ||
      f.type === 'textarea' ||
      f.type === 'number' ||
      f.type === 'checkbox'
    ) {
      if ('hasMany' in f && f.hasMany) continue
      out.push({ ...base, type: f.type })
    } else if (f.type === 'select' && !f.hasMany) {
      out.push({
        ...base,
        type: 'select',
        options: f.options.map((o) =>
          typeof o === 'string'
            ? { value: o, label: o }
            : { value: o.value, label: labelOf(o.label, o.value) },
        ),
      })
    } else if (f.type === 'upload' && typeof f.relationTo === 'string' && !f.hasMany) {
      out.push({ ...base, type: 'upload', relationTo: f.relationTo })
    } else if (f.type === 'relationship' && typeof f.relationTo === 'string') {
      // filterOptions (e.g. only brands) can't be honoured by the picker here: such fields stay in «Усі поля»
      if (f.filterOptions) continue
      const rel = payload.collections[f.relationTo as keyof typeof payload.collections]
      if (!rel) continue
      out.push({
        ...base,
        type: 'relationship',
        relationTo: f.relationTo,
        hasMany: !!f.hasMany,
        titleField: rel.config.admin?.useAsTitle || 'id',
      })
    } else if (f.type === 'array') {
      const inner = quickFields(payload, f.fields)
      if (!inner.length) continue
      const l = f.labels?.singular
      out.push({
        ...base,
        type: 'array',
        fields: inner,
        rowLabel: l ? labelOf(l, base.label) : 'Рядок',
        ...(typeof f.minRows === 'number' ? { minRows: f.minRows } : {}),
        ...(typeof f.maxRows === 'number' ? { maxRows: f.maxRows } : {}),
      })
    }
  }
  return out
}

/** The blocks the collection's `layout` takes, in the chooser's order (by group, then as the config lists them). */
export function blockCatalog(payload: Payload, collection: 'pages' | 'categories'): BlockInfo[] {
  const out: BlockInfo[] = []
  const walk = (fields: Field[]) => {
    for (const f of fields) {
      if (f.type === 'blocks' && 'name' in f && f.name === 'layout') {
        for (const b of (f.blocks ?? []) as Block[]) {
          out.push({
            slug: b.slug,
            label: labelOf(b.labels?.singular, b.slug),
            image: b.imageURL ?? null,
            fields: quickFields(payload, b.fields),
            group: groupOf(b.slug),
            ...(LEGACY_BLOCKS.has(b.slug) ? { legacy: true } : {}),
          })
        }
      }
      if ('fields' in f && Array.isArray(f.fields)) walk(f.fields as Field[])
      if (f.type === 'tabs') for (const t of f.tabs) walk(t.fields)
    }
  }
  walk(payload.collections[collection].config.fields)
  return out
    .map((b, i) => ({ b, i }))
    .sort((x, y) => GROUP_ORDER.indexOf(x.b.group) - GROUP_ORDER.indexOf(y.b.group) || x.i - y.i)
    .map(({ b }) => b)
}

const TITLE_KEYS = ['blockName', 'heading', 'title', 'label', 'eyebrow', 'text']

export function sectionTitle(block: Record<string, unknown>): string {
  for (const k of TITLE_KEYS) {
    const v = block[k]
    if (typeof v === 'string' && v.trim())
      return v.replace(/\*/g, '').replace(/\s+/g, ' ').trim().slice(0, 80)
  }
  // The first slide / item's heading (hero slider, promo grid…)
  for (const v of Object.values(block)) {
    if (Array.isArray(v) && v[0] && typeof v[0] === 'object') {
      const inner = sectionTitle(v[0] as Record<string, unknown>)
      if (inner) return inner
    }
  }
  // A text block: the start of its rich text
  for (const v of Object.values(block)) {
    if (v && typeof v === 'object' && 'root' in v) {
      const words = richWords((v as { root: unknown }).root)
      if (words) return words.length > 80 ? `${words.slice(0, 79)}…` : words
    }
  }
  return ''
}

/** The plain words of a Lexical rich text (first ~100 characters) */
function richWords(node: unknown, out: string[] = []): string {
  if (!node || typeof node !== 'object' || out.join(' ').length > 100) return out.join(' ')
  const n = node as { text?: unknown; children?: unknown }
  if (typeof n.text === 'string' && n.text.trim()) out.push(n.text.trim())
  if (Array.isArray(n.children)) for (const c of n.children) richWords(c, out)
  return out.join(' ').replace(/\s+/g, ' ').trim()
}

export async function sectionsOf(payload: Payload, owner: SectionsOwner): Promise<SectionRow[]> {
  const doc =
    owner.collection === 'pages'
      ? await payload.findByID({
          collection: 'pages',
          id: owner.id,
          depth: 0,
          draft: true,
          overrideAccess: true,
        })
      : await payload.findByID({
          collection: 'categories',
          id: owner.id,
          depth: 0,
          overrideAccess: true,
        })
  const labels = blockLabels(payload, owner.collection)
  return ((doc.layout ?? []) as unknown as Record<string, unknown>[]).map((b) => ({
    id: String(b.id ?? ''),
    type: String(b.blockType),
    label: labels[String(b.blockType)] ?? String(b.blockType),
    title: sectionTitle(b),
  }))
}
