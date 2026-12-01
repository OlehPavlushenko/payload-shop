// Section background field for storefront blocks (the theme's colour schemes): none (page white), a soft
// green band (scheme-2) or a warm beige band. Plain data so block configs can import it; RenderBlocks
// turns the value into the band classes via sectionBackgroundClass.
import type { Field } from 'payload'

export const backgroundField: Field = {
  name: 'background',
  type: 'select',
  label: 'Фон секції',
  defaultValue: 'none',
  options: [
    { label: 'Без фону', value: 'none' },
    { label: 'Світло-зелена смуга', value: 'secondary' },
    { label: 'Бежева смуга', value: 'muted' },
  ],
}

/** Wrapper classes for a block's section: a band gets its own background and padding on both sides. */
export function sectionBackgroundClass(background: unknown): string | null {
  if (background === 'secondary') return 'sec sec--band bg-secondary'
  if (background === 'muted') return 'sec sec--band bg-muted'
  return null
}
