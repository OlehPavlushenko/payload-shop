// Pure pieces of «Швидкий перегляд» (./QuickView, ./useQuickView): the variant option shapes, the variant types of a
// product's variants as groups (colour swatches when every option has a photo or a colour), the plain text of a
// Lexical description, spec order, feature labels and a variant's options as one line. No React.
import type { Media, Product, Variant, VariantOption } from '@/payload-types'

import { optionPhotos, photoFor as photoOf } from '@/components/product/variantPhotos'
import { FEATURE_OPTIONS } from '@/lib/productFilters'
import { isColourType, optionText, swatchBackground } from '@/lib/swatch'

export type Loaded = { product: Product; variants: Variant[] }
export type Opt = VariantOption & { swatch?: string | null }
export type Group = { id: number; name: string; label: string; colour: boolean; options: Opt[] }
export const optOf = (o: unknown): Opt | null => (o && typeof o === 'object' ? (o as Opt) : null)
export const typeOf = (o: Opt) =>
  typeof o.variantType === 'object' && o.variantType ? o.variantType : null
export const swatchOf = (o: Opt) => swatchBackground(o.swatch, o.label)
export const optionIds = (v: Variant) =>
  (v.options ?? []).map((o) => optOf(o)?.id).filter((x): x is number => !!x)

// The variant types of these variants with their options, in the order they first appear
export function groupsOf(
  variants: Variant[],
  gallery: Product['gallery'] | undefined,
  swatchFor: (name?: string | null) => string,
): Group[] {
  const photos = optionPhotos(gallery)
  const groups = new Map<number, Group>()
  for (const v of variants)
    for (const raw of v.options ?? []) {
      const o = optOf(raw)
      const t = o && typeOf(o)
      if (!o || !t) continue
      const g = groups.get(t.id) ?? {
        id: t.id,
        name: t.name,
        label: t.label,
        colour: false,
        options: [],
      }
      if (!g.options.some((x) => x.id === o.id)) g.options.push(o)
      groups.set(t.id, g)
    }
  // Options in the admin's order (as on the product page)
  return [...groups.values()].map((g) => ({
    ...g,
    options: [...g.options].sort((a, b) => a.id - b.id),
    colour:
      isColourType(g.label) &&
      g.options.every(
        (o) => (swatchFor(g.name) === 'photo' && photoOf(photos, o.id)) || swatchOf(o),
      ),
  }))
}

// The visible text of a Lexical rich text (its text nodes, paragraphs joined by spaces)
export function plainText(node: unknown): string {
  const n = node as { text?: string; children?: unknown[]; root?: unknown } | null
  if (!n) return ''
  if (n.root) return plainText(n.root)
  if (typeof n.text === 'string') return n.text
  return (n.children ?? []).map(plainText).join(' ').replace(/\s+/g, ' ').trim()
}
// Specs a buyer weighs first (amount, course); the rest only to fill up to 3
export const SPEC_LATER = /країна|термін|склад|виробник/i
export const featureLabel = (v: string) => FEATURE_OPTIONS.find((o) => o.value === v)?.label ?? v

export const media = (m: unknown): Media | null =>
  m && typeof m === 'object' ? (m as Media) : null
export const optionLabel = (v: Variant) =>
  (v.options ?? [])
    .map((o) => (optOf(o) ? optionText(typeOf(o as Opt)?.label, (o as Opt).label) : ''))
    .filter(Boolean)
    .join(' · ') ||
  v.title ||
  ''
