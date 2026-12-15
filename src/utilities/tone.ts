// deeperTone('#e9efe4') → 'oklch(0.76 0.06 131)': a darker, richer tone of the same hue as a pale colour, worked out
// here instead of with CSS relative colours (Chrome loses the hue of near-grey pastels there and draws them pink).
// Used for the drawings on tinted tiles (blocks/CategoryTiles) and blog covers (deeperToneHex). Plain maths: sRGB ↔ OKLab ↔ OKLCh.
const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
const gam = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)

/** The same tone as #rrggbb (for SVG renderers without oklch, e.g. the blog cover maker). */
export function deeperToneHex(
  hex: string | null | undefined,
  darker = 0.17,
  richer = 0.05,
): string | undefined {
  const t = deeperTone(hex, darker, richer)
  if (!t) return undefined
  const [L, C, H] = t.slice(6, -1).split(' ').map(Number)
  const a = C * Math.cos((H * Math.PI) / 180),
    b = C * Math.sin((H * Math.PI) / 180)
  const l_ = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m_ = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s_ = (L - 0.0894841775 * a - 1.291485548 * b) ** 3
  const rgb = [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ]
  return (
    '#' +
    rgb
      .map((c) =>
        Math.round(Math.min(1, Math.max(0, gam(c))) * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}

export function deeperTone(
  hex: string | null | undefined,
  darker = 0.17,
  richer = 0.05,
): string | undefined {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex ?? '')
  if (!m) return undefined
  const h6 = m[1].length === 3 ? [...m[1]].map((x) => x + x).join('') : m[1]
  const [r, g, b] = [0, 2, 4].map((i) => lin(parseInt(h6.slice(i, i + 2), 16) / 255))
  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_
  const C = Math.hypot(A, B)
  const H = ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360
  return `oklch(${Math.max(0, L - darker).toFixed(3)} ${Math.min(C + richer, 0.12).toFixed(3)} ${H.toFixed(1)})`
}
