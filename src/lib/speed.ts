// The shop's speed as its visitors feel it: which metrics are counted, their «good» / «poor» limits (Google's Core Web
// Vitals), the histogram edges they are kept in, the value 75% of visitors get or better (p75), and the days when it got
// clearly worse. Shared by the browser (components/SpeedTrack), the counter (lib/speed.server), «Аналітика» and tests.
export type SpeedMetric = 'LCP' | 'INP' | 'CLS' | 'TTFB'
export type SpeedPage = 'home' | 'catalog' | 'product' | 'checkout' | 'other'
export type SpeedDevice = 'phone' | 'desktop'
export type Grade = 'good' | 'fair' | 'poor'

type MetricInfo = {
  label: string
  hint: string
  good: number
  poor: number
  edges: number[]
}
export const METRICS: Record<SpeedMetric, MetricInfo> = {
  LCP: {
    label: 'Завантаження',
    hint: 'За скільки з’являється головне на сторінці',
    good: 2500,
    poor: 4000,
    edges: [500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 5000, 6000, 8000, 12000],
  },
  INP: {
    label: 'Реакція',
    hint: 'Як швидко сайт відповідає на натискання',
    good: 200,
    poor: 500,
    edges: [25, 50, 75, 100, 150, 200, 250, 300, 400, 500, 800, 1500],
  },
  CLS: {
    label: 'Стабільність',
    hint: 'Чи не стрибає сторінка, поки відкривається',
    good: 0.1,
    poor: 0.25,
    edges: [0.01, 0.025, 0.05, 0.075, 0.1, 0.15, 0.2, 0.25, 0.35, 0.5, 0.75, 1],
  },
  TTFB: {
    label: 'Відповідь сервера',
    hint: 'За скільки сервер починає віддавати сторінку',
    good: 800,
    poor: 1800,
    edges: [100, 200, 300, 400, 600, 800, 1000, 1300, 1800, 2500, 4000, 8000],
  },
}
export const METRIC_KEYS = Object.keys(METRICS) as SpeedMetric[]
export const PAGES: Record<SpeedPage, string> = {
  home: 'Головна',
  catalog: 'Каталог і пошук',
  product: 'Сторінка товару',
  checkout: 'Оформлення',
  other: 'Інші сторінки',
}
export const PAGE_KEYS = Object.keys(PAGES) as SpeedPage[]
export const DEVICES: Record<SpeedDevice, string> = { phone: 'Телефони', desktop: 'Комп’ютери' }
export const DEVICE_KEYS = Object.keys(DEVICES) as SpeedDevice[]
/** One more bucket than edges: the last holds everything above. */
export const BUCKETS = 13

export function pageKind(path: string): SpeedPage {
  if (path === '/') return 'home'
  if (/^\/(shop|catalog|search)(\/|$)/.test(path)) return 'catalog'
  if (path.startsWith('/products/')) return 'product'
  if (/^\/checkout(\/|$)/.test(path)) return 'checkout'
  return 'other'
}

export function bucketOf(metric: SpeedMetric, value: number): number {
  const i = METRICS[metric].edges.findIndex((e) => value <= e)
  return i < 0 ? BUCKETS - 1 : i
}

/** The value 75% of the openings had or better, read inside its bucket evenly; null without data. */
export function p75(metric: SpeedMetric, buckets: number[]): number | null {
  const n = buckets.reduce((a, b) => a + b, 0)
  if (!n) return null
  const { edges } = METRICS[metric]
  let left = n * 0.75
  for (let i = 0; i < BUCKETS; i++) {
    if (buckets[i] && left <= buckets[i]) {
      const from = i ? edges[i - 1] : 0
      const to = edges[Math.min(i, edges.length - 1)]
      return from + (Math.max(to, from) - from) * (left / buckets[i])
    }
    left -= buckets[i]
  }
  return edges[edges.length - 1]
}

/** Graded as it is shown: «2,5 с» is never green in one place and yellow in another. */
export function gradeOf(metric: SpeedMetric, v: number): Grade {
  const step = metric === 'CLS' ? 0.01 : v >= 1000 ? 100 : 10
  const shown = Math.round(v / step) * step
  const { good, poor } = METRICS[metric]
  return shown <= good + step / 10 ? 'good' : shown <= poor + step / 10 ? 'fair' : 'poor'
}

/** «2,1 с», «180 мс», «0,04». */
export function speedText(metric: SpeedMetric, v: number): string {
  const num = (x: number, digits: number) =>
    x.toLocaleString('uk-UA', { minimumFractionDigits: digits, maximumFractionDigits: digits })
  if (metric === 'CLS') return num(v, 2)
  return v >= 1000 ? `${num(v / 1000, 1)}\u00a0с` : `${Math.round(v / 10) * 10}\u00a0мс`
}

export type DayValue = { day: string; value: number | null; n: number }
export type SpeedDrop = { from: string; to: string; before: number; value: number }

/** Fewer openings a day than this say little: one slow phone would make a «drop». */
const MIN_OPENINGS = 20
const BEFORE_DAYS = 14

/** The stretches of days clearly slower than the two weeks before them: at least a quarter worse and past «good»,
 * two measured days or more — one bad day is mostly a few slow phones. */
export function speedDrops(metric: SpeedMetric, days: DayValue[]): SpeedDrop[] {
  const out: (SpeedDrop & { days: number })[] = []
  let open: (SpeedDrop & { days: number }) | null = null
  const calm: number[] = []
  for (const d of days) {
    if (d.value === null || d.n < MIN_OPENINGS) continue
    const base = [...calm.slice(-BEFORE_DAYS)].sort((a, b) => a - b)
    const before = base.length >= 5 ? base[Math.floor(base.length / 2)] : null
    if (before !== null && d.value > before * 1.25 && d.value > METRICS[metric].good) {
      if (open) {
        open.to = d.day
        open.value = Math.max(open.value, d.value)
        open.days++
      } else out.push((open = { from: d.day, to: d.day, before, value: d.value, days: 1 }))
    } else {
      open = null
      calm.push(d.value)
    }
  }
  return out.filter((d) => d.days > 1).map(({ days: _, ...d }) => d)
}
