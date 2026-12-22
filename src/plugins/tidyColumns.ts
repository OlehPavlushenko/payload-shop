// Admin tables offer only columns that make sense in a table. Payload lists every field in «Стовпці», so the
// products list offered form widgets («Variants Editor» showed «<Variants Editor: порожньо>» in every row), every
// sub-field of the long tabs («Блоки сторінки товару > Склад» …), rich text, JSON, block lists. Runs after all
// other plugins (the ecommerce and form-builder collections are there too) and sets admin.disableListColumn on:
// - ui fields (also no filter: they hold no data) and fields hidden in the form (admin.hidden: the ecommerce
//   plugin's «Увімкнути варіанти», «Типи варіантів» behind our own editor);
// - rich text, JSON, code, blocks, joins, arrays without their own table cell (admin.components.Cell);
// - fields inside a named group or tab (their «Group > field» columns), unless the collection's defaultColumns
//   names them (orders: contact.fullName, delivery.waybill…).
// - fields shown only on a condition (admin.condition: a discount's «Купи (шт.)» exists only for «2+1» — 36 columns
//   of mostly empty cells);
// - media's technical URL / Thumbnail URL.
// «Редагувати» for several selected rows (bulk edit) offers only fields that may be the same for all of them: number,
// select, checkbox, radio, date, relationship. Text, photos, rich text, arrays, blocks, unique, hidden and read-only
// fields get admin.disableBulkEdit (setting one «Фото» or «Назва» on 20 products would overwrite all of them).
// Checkbox columns get components/admin/BoolCell («✓ так» / «—») unless the field has its own Cell.
// A few plugin labels read badly in the table and are put in Ukrainian here (RELABEL).
// Collections with drafts get components/admin/BulkStatusGuard before the table (hides a publish button that would
// change nothing). A field that sets admin.disableListColumn itself is left as it is. Payload Plugin.
import type { CollectionConfig, Config, Field, Plugin } from 'payload'

const NO_COLUMN = new Set(['ui', 'richText', 'json', 'code', 'blocks', 'join', 'array'])
const NO_COLUMN_NAMES: Record<string, string[]> = { media: ['url', 'thumbnailURL'] }
const RELABEL: Record<string, Record<string, string>> = {
  'form-submissions': { form: 'Форма' },
  forms: { submitButtonLabel: 'Текст кнопки' },
  media: { mimeType: 'Тип файлу', filesize: 'Розмір файлу', width: 'Ширина', height: 'Висота' },
}

type AnyField = Field & {
  name?: string
  fields?: Field[]
  tabs?: (AnyField & { fields: Field[] })[]
  admin?: Record<string, unknown> & { components?: Record<string, unknown> }
}

function hide(field: AnyField, filterToo = false): AnyField {
  if (field.admin && 'disableListColumn' in field.admin) return field
  return {
    ...field,
    admin: {
      ...field.admin,
      disableListColumn: true,
      ...(filterToo ? { disableListFilter: true } : {}),
    },
  } as AnyField
}

type Ctx = { keep: Set<string>; drop: string[]; labels: Record<string, string> }

function walk(fields: Field[], prefix: string, nested: boolean, ctx: Ctx): Field[] {
  return fields.map((f) => {
    const field = f as AnyField
    const path = field.name ? `${prefix}${field.name}` : prefix
    if (field.type === 'tabs' && field.tabs) {
      return {
        ...field,
        tabs: field.tabs.map((t) => {
          const named = 'name' in t && !!t.name
          return {
            ...t,
            fields: walk(t.fields, named ? `${prefix}${t.name}.` : prefix, nested || named, ctx),
          }
        }),
      } as Field
    }
    if (field.type === 'group' && field.fields) {
      const named = !!field.name
      const inner = {
        ...field,
        fields: walk(field.fields, named ? `${path}.` : prefix, nested || named, ctx),
      } as AnyField
      return (named ? hide(inner) : inner) as Field
    }
    if ((field.type === 'row' || field.type === 'collapsible') && field.fields) {
      return { ...field, fields: walk(field.fields, prefix, nested, ctx) } as Field
    }
    if (field.type === 'ui' || field.admin?.hidden === true) return hide(field, true) as Field
    const label = field.name && !nested ? ctx.labels[field.name] : undefined
    if (ctx.keep.has(path)) return (label ? { ...field, label } : field) as Field
    if (label) return { ...field, label } as Field
    if (field.name && !nested && ctx.drop.includes(field.name)) return hide(field) as Field
    if (field.admin?.condition) return hide(field) as Field
    if (field.type === 'array' && field.admin?.components?.Cell) return field as Field
    if (NO_COLUMN.has(field.type) || nested) return hide(field) as Field
    return field as Field
  })
}

const BOOL_CELL = '@/components/admin/BoolCell#BoolCell'

function cells(fields: Field[]): Field[] {
  return fields.map((f) => {
    const field = f as AnyField
    if (field.type === 'tabs' && field.tabs)
      return { ...field, tabs: field.tabs.map((t) => ({ ...t, fields: cells(t.fields) })) } as Field
    if (
      (field.type === 'group' || field.type === 'row' || field.type === 'collapsible') &&
      field.fields
    ) {
      return { ...field, fields: cells(field.fields) } as Field
    }
    if (field.type !== 'checkbox' || field.admin?.components?.Cell) return field as Field
    return {
      ...field,
      admin: { ...field.admin, components: { ...field.admin?.components, Cell: BOOL_CELL } },
    } as Field
  })
}

const GUARD = '@/components/admin/BulkStatusGuard#BulkStatusGuard'
const BULK_OK = new Set(['number', 'select', 'checkbox', 'radio', 'date', 'relationship'])

function bulk(fields: Field[]): Field[] {
  return fields.map((f) => {
    const field = f as AnyField
    if (field.type === 'tabs' && field.tabs)
      return { ...field, tabs: field.tabs.map((t) => ({ ...t, fields: bulk(t.fields) })) } as Field
    if (
      (field.type === 'group' || field.type === 'row' || field.type === 'collapsible') &&
      field.fields
    ) {
      return { ...field, fields: bulk(field.fields) } as Field
    }
    if (field.admin && 'disableBulkEdit' in field.admin) return field as Field
    const unique = 'unique' in field && field.unique
    const ok =
      BULK_OK.has(field.type) &&
      !unique &&
      field.admin?.hidden !== true &&
      field.admin?.readOnly !== true
    return (ok ? field : { ...field, admin: { ...field.admin, disableBulkEdit: true } }) as Field
  })
}

function tidy(c: CollectionConfig): CollectionConfig {
  const ctx: Ctx = {
    keep: new Set(c.admin?.defaultColumns ?? []),
    drop: NO_COLUMN_NAMES[c.slug] ?? [],
    labels: RELABEL[c.slug] ?? {},
  }
  const fields = cells(bulk(walk(c.fields, '', false, ctx)))
  if (!(typeof c.versions === 'object' && c.versions?.drafts)) return { ...c, fields }
  // Drafts: the selection bar hides «Опублікувати» / «Скасувати публікацію» when it would change nothing
  const before = c.admin?.components?.beforeListTable ?? []
  return {
    ...c,
    fields,
    admin: {
      ...c.admin,
      components: { ...c.admin?.components, beforeListTable: [...before, GUARD] },
    },
  }
}

export const tidyColumns: Plugin = (config: Config): Config => ({
  ...config,
  collections: (config.collections ?? []).map(tidy),
})
