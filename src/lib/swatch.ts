// Colour swatches for variant options (the filters' circles and the product page's colour picker): the option's
// own «Колір для фільтра», or a guess from its name (Чорний, Білий, Синій…), and whether a variant type is a colour.
// Plain TypeScript, shared by the server (lib/variantFacets.server) and the browser (components/product).

const COLORS: [RegExp, string][] = [
  [/чорн|black/i, '#1d1d1b'],
  [/біл|white/i, '#ffffff'],
  [/сір|grey|gray/i, '#9a9a96'],
  [/синій|синя|navy|blue/i, '#2f4f8f'],
  [/блакит|sky/i, '#8ec5e8'],
  [/зелен|green/i, '#4a8a42'],
  [/червон|red/i, '#c0392b'],
  [/рожев|pink/i, '#f0a8bd'],
  [/пурпур|фіолет|бузков|purple|violet/i, '#7b4fa0'],
  [/жовт|yellow/i, '#f1c232'],
  [/помаранч|orange/i, '#e8833a'],
  [/корич|brown/i, '#7a4b2a'],
  [/беж|beige|nude/i, '#e6d3b8'],
]
export const guessSwatch = (label: string) => COLORS.find(([re]) => re.test(label))?.[1]

/** A variant type that is a colour (by its name), or a list of options with their own swatches. */
export const isColourType = (label?: string | null) => /колір|кольор|відтін|color|colour|shade/i.test(label ?? '')
