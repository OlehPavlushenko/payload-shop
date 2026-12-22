// The demo shop's site speed (scripts/demo-shop/history.mjs): speed_stats rows as real visitors would leave them, with
// one drop — the product page on phones got slow for six days after an update and the next update fixed it. The
// histogram edges must be the ones of src/lib/speed.ts METRICS (tests/int/speed checks).
export const EDGES = {
  LCP: [500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 5000, 6000, 8000, 12000],
  INP: [25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 800, 1500],
  CLS: [0.01, 0.025, 0.05, 0.075, 0.1, 0.15, 0.2, 0.25, 0.35, 0.5, 0.75, 1],
  TTFB: [100, 200, 300, 400, 600, 800, 1000, 1300, 1800, 2500, 4000, 8000],
}
// The middle visitor's value: phones; computers are PC times that
const MIDDLE = {
  home: { LCP: 1750, INP: 95, CLS: 0.012, TTFB: 210 },
  catalog: { LCP: 1900, INP: 130, CLS: 0.02, TTFB: 260 },
  product: { LCP: 1650, INP: 105, CLS: 0.015, TTFB: 190 },
  checkout: { LCP: 1500, INP: 140, CLS: 0.03, TTFB: 320 },
  other: { LCP: 1450, INP: 80, CLS: 0.01, TTFB: 230 },
}
const PC = { LCP: 0.62, INP: 0.45, CLS: 0.8, TTFB: 0.9 }
const SHARE = { home: 0.3, catalog: 0.24, product: 0.32, checkout: 0.05, other: 0.09 }
const VERSIONS = [
  [150, '1.0.0'],
  [80, '1.0.1'],
  [24, '1.1.0'],
  [18, '1.1.1'],
  [0, '1.2.0'],
]

export function writeSpeed({ add, rnd, days }) {
  const normal = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd())
  for (const { day, visits, slow, i } of days) {
    const version = VERSIONS.findLast(([from]) => i <= from || from === 150)?.[1]
    for (const page of Object.keys(MIDDLE))
      for (const device of ['phone', 'desktop']) {
        const n = Math.round(visits * 1.6 * SHARE[page] * (device === 'phone' ? 0.74 : 0.26))
        if (!n) continue
        for (const metric of Object.keys(EDGES)) {
          const bad =
            slow && page === 'product' && device === 'phone' && metric === 'LCP' ? 1.95 : 1
          const middle = MIDDLE[page][metric] * (device === 'desktop' ? PC[metric] : 1) * bad
          const b = Array(13).fill(0)
          for (let k = 0; k < n; k++) {
            const v = middle * Math.exp(normal() * (metric === 'CLS' ? 0.9 : 0.42))
            const at = EDGES[metric].findIndex((e) => v <= e)
            b[at < 0 ? 12 : at]++
          }
          add('speed_stats', {
            key: `${day}:${page}:${device}:${metric}`,
            day,
            page,
            device,
            metric,
            version,
            n,
            ...Object.fromEntries(b.map((x, k) => [`b${k}`, x])),
          })
        }
      }
  }
}
