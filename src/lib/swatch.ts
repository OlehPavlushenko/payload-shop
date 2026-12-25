// Colour swatches for variant options (the filters' pills, the product page, quick view and cards): the option's own
// «Колір для фільтра» — one colour, or two / three comma-separated for mixed colours (diagonal halves, conic thirds) —
// or a guess from its name (Чорний, Білий, Синій…), as a CSS background; and whether a variant type is a colour.
// Plain TypeScript, shared by the server (lib/variantFacets.server) and the browser (components/product).

const COLORS: [RegExp, string][] = [
  [/чорн|black/i, '#1d1d1b'],
  [/біл|white/i, '#ffffff'],
  [/сір|grey|gray/i, '#9a9a96'],
  [/синій|синя|navy|blue/i, '#2f4f8f'],
  [/блакит|sky/i, '#8ec5e8'],
  [/олив|olive/i, '#7a7f4b'],
  [/мʼят|м’ят|м'ят|mint/i, '#a9d8c3'],
  [/персик|peach/i, '#f4b795'],
  [/зелен|green/i, '#4a8a42'],
  [/червон|red/i, '#c0392b'],
  [/рожев|pink/i, '#f0a8bd'],
  [/пурпур|фіолет|бузков|purple|violet/i, '#7b4fa0'],
  [/жовт|yellow/i, '#f1c232'],
  [/помаранч|orange/i, '#e8833a'],
  [/корич|шоколад|brown/i, '#7a4b2a'],
  [/беж|beige|nude/i, '#e6d3b8'],
]
export const guessSwatch = (label: string) => COLORS.find(([re]) => re.test(label))?.[1]

/** A variant type that is a colour (by its name), or a list of options with their own swatches. */
export const isColourType = (label?: string | null) =>
  /колір|кольор|відтін|color|colour|shade/i.test(label ?? '')

/** A colour of ONE part of the product («Колір коробки»), not of the whole («Колір», «Відтінок»): the name has to be
 * written beside the value, or «Рожева» says nothing. */
export const isPartColour = (label?: string | null) =>
  isColourType(label) && (label ?? '').trim().split(/\s+/).length > 1

/** A chosen option in the cart: «Чорний», but «Колір коробки: рожева» for a part's colour. */
export const optionText = (type: string | null | undefined, label: string) =>
  isPartColour(type) ? `${type}: ${label.toLowerCase()}` : label

const COLOUR = /^#[0-9a-f]{3,8}$/i

/** The CSS background of a swatch: «#7a9bb5» → that colour, «#8a9ba8,#b7c6d6» → diagonal halves, three colours →
 * conic thirds; empty or invalid → a colour guessed from the option's name (undefined when there is none). */
export function swatchBackground(value?: string | null, label?: string | null): string | undefined {
  const parts = (value ?? '')
    .split(',')
    .map((x) => x.trim())
    .filter((x) => COLOUR.test(x))
    .slice(0, 3)
  if (parts.length === 1) return parts[0]
  if (parts.length === 2) return `linear-gradient(135deg, ${parts[0]} 50%, ${parts[1]} 50%)`
  if (parts.length === 3)
    return `conic-gradient(${parts[0]} 0 120deg, ${parts[1]} 0 240deg, ${parts[2]} 0 360deg)`
  return label ? guessSwatch(label) : undefined
}
