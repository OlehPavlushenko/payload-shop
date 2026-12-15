// The sections of a page or a category landing as the admin lists them (A/B tests' section picker, the theme editor's
// page builder): block id, type, the block's Ukrainian name from its config (labels.singular) and a short title from
// its own fields (blockName, heading, title…; «*accent*» marks dropped). Reads the latest draft of a page.
// blockCatalog: the blocks a layout can take (name, preview picture, and the simple fields the page builder edits in
// place — text, textarea, number, checkbox, select at the block's top level or in its rows, never conditional ones).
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
  type: 'text' | 'textarea' | 'number' | 'checkbox' | 'select'
  options?: { value: string; label: string }[]
}
export type BlockInfo = { slug: string; label: string; image: string | null; fields: QuickField[] }

function quickFields(fields: Field[], out: QuickField[] = []): QuickField[] {
  for (const f of fields) {
    if (out.length >= 8) break
    const admin = (f as { admin?: { hidden?: boolean; condition?: unknown; readOnly?: boolean } })
      .admin
    if (admin?.hidden || admin?.condition || admin?.readOnly) continue
    if (f.type === 'row' || (f.type === 'collapsible' && !('name' in f))) {
      quickFields(f.fields, out)
      continue
    }
    if (!('name' in f) || f.name === 'blockName') continue
    if (
      f.type === 'text' ||
      f.type === 'textarea' ||
      f.type === 'number' ||
      f.type === 'checkbox'
    ) {
      if ('hasMany' in f && f.hasMany) continue
      out.push({ name: f.name, label: labelOf(f.label, f.name), type: f.type })
    } else if (f.type === 'select' && !f.hasMany) {
      out.push({
        name: f.name,
        label: labelOf(f.label, f.name),
        type: 'select',
        options: f.options.map((o) =>
          typeof o === 'string'
            ? { value: o, label: o }
            : { value: o.value, label: labelOf(o.label, o.value) },
        ),
      })
    }
  }
  return out
}

/** The blocks the collection's `layout` takes, in the chooser's order. */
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
            fields: quickFields(b.fields),
          })
        }
      }
      if ('fields' in f && Array.isArray(f.fields)) walk(f.fields as Field[])
      if (f.type === 'tabs') for (const t of f.tabs) walk(t.fields)
    }
  }
  walk(payload.collections[collection].config.fields)
  return out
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
  return ''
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
