// Section background field for storefront blocks (the theme's colour schemes): none (page white), a warm
// beige band (--secondary) or a light one (--muted), or a beige rounded card inside the page's margins (.sec--card); alternating plain and tinted sections gives a page its rhythm. Plain data so block configs can import it; RenderBlocks
// turns the value into the band classes via sectionBackgroundClass.
import type { Field } from 'payload'

export const backgroundField: Field = {
  name: 'background',
  type: 'select',
  label: 'Фон секції',
  defaultValue: 'none',
  options: [
    { label: 'Без фону', value: 'none' },
    { label: 'Бежева смуга', value: 'secondary' },
    { label: 'Світла смуга', value: 'muted' },
    { label: 'Бежева картка (з полями, заокруглена)', value: 'card' },
  ],
}

/** Wrapper classes for a block's section: a band gets its own background and padding on both sides. */
export function sectionBackgroundClass(background: unknown): string | null {
  if (background === 'secondary') return 'sec sec--band bg-secondary'
  if (background === 'muted') return 'sec sec--band bg-muted'
  if (background === 'card') return 'sec--card bg-secondary'
  return null
}
