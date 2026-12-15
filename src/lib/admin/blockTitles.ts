// Admin headers for blocks and their rows. withBlockTitles gives every block of a blocks field the header
// components/admin/BlockTitle (its heading next to the block type) and every array inside a block without its own
// RowLabel the row title components/admin/ItemTitle; withRowTitles does the second for any field list (shared
// content). Presentational only: admin components never change the schema. Used by Pages, Categories, Products and
// SharedContent.
import type { Block, Field } from 'payload'

const ITEM = '@/components/admin/ItemTitle#ItemTitle'

type AnyField = Field & {
  fields?: Field[]
  tabs?: { fields: Field[] }[]
  labels?: { singular?: unknown }
  admin?: Record<string, unknown> & { components?: Record<string, unknown> }
}

export function withRowTitles(fields: Field[]): Field[] {
  return fields.map((f) => {
    const field = f as AnyField
    if (field.type === 'tabs' && field.tabs)
      return {
        ...field,
        tabs: field.tabs.map((t) => ({ ...t, fields: withRowTitles(t.fields) })),
      } as Field
    if (
      (field.type === 'group' || field.type === 'row' || field.type === 'collapsible') &&
      field.fields
    ) {
      return { ...field, fields: withRowTitles(field.fields) } as Field
    }
    if (field.type !== 'array' || !field.fields) return field as Field
    const inner = withRowTitles(field.fields)
    if (field.admin?.components?.RowLabel) return { ...field, fields: inner } as Field
    const singular = typeof field.labels?.singular === 'string' ? field.labels.singular : undefined
    return {
      ...field,
      fields: inner,
      admin: {
        ...field.admin,
        components: {
          ...field.admin?.components,
          RowLabel: { path: ITEM, clientProps: { singular } },
        },
      },
    } as Field
  })
}

export const withBlockTitles = (blocks: Block[]): Block[] =>
  blocks.map((b) => ({
    ...b,
    fields: withRowTitles(b.fields),
    admin: {
      ...b.admin,
      components: {
        ...b.admin?.components,
        Label: {
          path: '@/components/admin/BlockTitle#BlockTitle',
          clientProps: {
            label: typeof b.labels?.singular === 'string' ? b.labels.singular : b.slug,
          },
        },
      },
    },
  }))
