// The interactive parts of «Аналітика» (client): the four KPI cards with sparklines and a delta against the period
// before — a click picks which one the big chart shows — the big line chart by day (this period as an area + line,
// the period before dashed, y gridlines, date labels, a hover crosshair with a tooltip), and the products table
// sorted on the client by a click on a column title (no navigation, the page doesn't jump), 20 rows a page (../Pager). Hand-written SVG, sized
// to its box with a ResizeObserver; colours from Payload's admin tokens (./index.scss). Data comes from ./index.
'use client'

import React, { useEffect, useMemo, useRef, useState } from 'react'

import { Pager } from '../Pager'

export type KpiKind = 'uah' | 'count' | 'pct'
export type Kpi = {
  key: string
  label: string
  kind: KpiKind
  total: number
  prevTotal: number | null
  series: number[]
  prev: number[]
}
export type ProductRow = {
  id: number
  title: string
  image: string | null
  views: number
  wishlist: number
  cart: number
  bought: number
  orders: number
}

const fmt = (kind: KpiKind, v: number) =>
  kind === 'uah'
    ? `${Math.round(v).toLocaleString('uk-UA')} ₴`
    : kind === 'pct'
      ? `${v.toLocaleString('uk-UA', { maximumFractionDigits: 1 })}%`
      : Math.round(v).toLocaleString('uk-UA')
// Axis labels: thousands as «тис.» on the whole axis once its top reaches 10 000
const short = (kind: KpiKind, v: number, top: number) =>
  kind === 'uah' && top >= 10000
    ? v
      ? `${(v / 1000).toLocaleString('uk-UA', { maximumFractionDigits: 1 })} тис.`
      : '0'
    : fmt(kind, v).replace(' ₴', '')
export const dayLabel = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short' })

/** Change against the period before: a percent for sums, percentage points for a rate; null when there's nothing to compare. */
function change(k: Kpi): { text: string; up: boolean } | null {
  if (k.prevTotal == null || k.prevTotal === 0) return null
  if (k.kind === 'pct') {
    const d = Math.round((k.total - k.prevTotal) * 10) / 10
    return { text: `${Math.abs(d).toLocaleString('uk-UA')} п.п.`, up: d >= 0 }
  }
  const d = Math.round(((k.total - k.prevTotal) / k.prevTotal) * 100)
  return { text: `${Math.abs(d)}%`, up: d >= 0 }
}

function Delta({ k }: { k: Kpi }) {
  const c = change(k)
  if (!c) return <span className="an-delta is-none">—</span>
  return (
    <span
      className={`an-delta ${c.up ? 'is-up' : 'is-down'}`}
      title="Порівняно з попереднім періодом"
    >
      {c.up ? '↑' : '↓'} {c.text}
    </span>
  )
}

function Spark({ s }: { s: number[] }) {
  const w = 160
  const h = 34
  const max = Math.max(...s, 1)
  const pts = s.map((v, i) => [
    s.length > 1 ? (i / (s.length - 1)) * w : w / 2,
    h - 3 - (v / max) * (h - 8),
  ])
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ')
  return (
    <svg aria-hidden className="an-spark" preserveAspectRatio="none" viewBox={`0 0 ${w} ${h}`}>
      <path className="an-spark__area" d={`${d} L${w} ${h} L0 ${h}Z`} />
      <path className="an-spark__line" d={d} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** Every `every`-th day has a label, and the last one (right-aligned) when there is room after the label before it. */
export const dayLabelShown = (i: number, n: number, every: number, x: (i: number) => number) =>
  i % every === 0
    ? i === n - 1 || i === 0 || x(n - 1) - x(i) >= 48
    : i === n - 1 && x(i) - x(i - (i % every)) >= 84

// A round step for the y axis: 1, 2, 2.5 or 5 × 10^n
export function niceStep(raw: number) {
  const p = Math.pow(10, Math.floor(Math.log10(raw || 1)))
  return ([1, 2, 2.5, 5, 10].find((m) => m * p >= raw) ?? 10) * p
}

function LineChart({ k, days }: { k: Kpi; days: string[] }) {
  const box = useRef<HTMLDivElement>(null)
  const [W, setW] = useState(900)
  const [hover, setHover] = useState<number | null>(null)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(280, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const H = 240
  const L = 56
  const R = 12
  const T = 12
  const B = 28
  const n = k.series.length
  const step = niceStep(Math.max(...k.series, ...k.prev, 0) / 4 || 1)
  const max = step * 4
  const x = (i: number) => L + (n > 1 ? (i / (n - 1)) * (W - L - R) : (W - L - R) / 2)
  const y = (v: number) => T + (1 - v / max) * (H - T - B)
  const path = (a: number[]) =>
    a.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - L) / 90))))

  const onMove = (e: React.PointerEvent<SVGRectElement>) => {
    const r = e.currentTarget.ownerSVGElement!.getBoundingClientRect()
    const px = e.clientX - r.left
    setHover(Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1)))))
  }
  const h = hover
  const diff =
    h != null && k.prev[h] ? Math.round(((k.series[h] - k.prev[h]) / k.prev[h]) * 100) : null

  return (
    <div className="an-chart" ref={box}>
      <svg height={H} role="img" aria-label={`${k.label} по днях`} width={W}>
        {[0, 1, 2, 3, 4].map((t) => (
          <g key={t}>
            <line className="an-chart__grid" x1={L} x2={W - R} y1={y(step * t)} y2={y(step * t)} />
            <text className="an-chart__axis" textAnchor="end" x={L - 8} y={y(step * t) + 4}>
              {short(k.kind, step * t, max)}
            </text>
          </g>
        ))}
        {days.map((d, i) => {
          if (!dayLabelShown(i, n, labelEvery, x)) return null
          return (
            <text
              className="an-chart__axis"
              key={d}
              textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}
              x={x(i)}
              y={H - 8}
            >
              {dayLabel(d)}
            </text>
          )
        })}
        <path
          className="an-chart__area"
          d={`${path(k.series)} L${x(n - 1)} ${y(0)} L${x(0)} ${y(0)}Z`}
        />
        <path className="an-chart__prev" d={path(k.prev)} />
        <path className="an-chart__line" d={path(k.series)} />
        {h != null && (
          <>
            <line className="an-chart__cross" x1={x(h)} x2={x(h)} y1={T} y2={H - B} />
            <circle className="an-chart__dot" cx={x(h)} cy={y(k.series[h])} r={5} />
          </>
        )}
        <rect
          fill="transparent"
          height={H}
          onPointerLeave={() => setHover(null)}
          onPointerMove={onMove}
          width={W - L - R}
          x={L}
          y={0}
        />
      </svg>
      {h != null && (
        <div
          className="an-chart__tip"
          style={{ left: Math.min(Math.max(x(h), 90), W - 90), top: y(k.series[h]) }}
        >
          <b>
            {new Date(`${days[h]}T12:00:00`).toLocaleDateString('uk-UA', {
              day: 'numeric',
              month: 'long',
              weekday: 'short',
            })}
          </b>
          <span>
            {fmt(k.kind, k.series[h])} · раніше {fmt(k.kind, k.prev[h] ?? 0)}
            {diff != null && ` (${diff >= 0 ? '+' : ''}${diff}%)`}
          </span>
        </div>
      )}
    </div>
  )
}

export function KpiPanel({ kpis, days }: { kpis: Kpi[]; days: string[] }) {
  const [at, setAt] = useState(0)
  const k = kpis[at]
  const c = change(k)
  return (
    <>
      <div className="an-kpis">
        {kpis.map((x, i) => (
          <button
            aria-pressed={i === at}
            className={`an-kpi${i === at ? ' is-on' : ''}`}
            key={x.key}
            onClick={() => setAt(i)}
            type="button"
          >
            <span className="an-kpi__label">{x.label}</span>
            <span className="an-kpi__row">
              <b>{fmt(x.kind, x.total)}</b>
              <Delta k={x} />
            </span>
            <Spark s={x.series} />
          </button>
        ))}
      </div>
      <section className="an-card">
        <header className="an-card__head">
          <div>
            <h2>{k.label} по днях</h2>
            <p>
              {fmt(k.kind, k.total)} за період
              {c
                ? `, ${c.up ? 'більше' : 'менше'} на ${c.text}, ніж у попередньому`
                : ', з попереднім періодом ще нема з чим порівняти'}
            </p>
          </div>
          <div className="an-legend">
            <span>
              <i /> цей період
            </span>
            <span>
              <i className="is-prev" /> попередній
            </span>
          </div>
        </header>
        <LineChart days={days} k={k} />
      </section>
    </>
  )
}

const pct = (a: number, b: number) => (b ? Math.min(100, Math.round((a / b) * 100)) : 0)
type Col = { key: string; label: string; v: (r: ProductRow) => number; rate?: [number, number] }
const COLS: Col[] = [
  { key: 'views', label: 'Перегляди', v: (r) => r.views },
  { key: 'wishlist', label: 'В обране', v: (r) => r.wishlist },
  { key: 'cart', label: 'У кошик', v: (r) => r.cart },
  { key: 'bought', label: 'Купили', v: (r) => r.bought },
  // Rates: red below the first, green from the second
  {
    key: 'vc',
    label: 'Перегляд → кошик',
    v: (r) => (r.views ? pct(r.cart, r.views) : -1),
    rate: [5, 15],
  },
  {
    key: 'cb',
    label: 'Кошик → покупка',
    v: (r) => (r.cart ? pct(r.orders, r.cart) : -1),
    rate: [20, 50],
  },
]

/** Products per page of the table (./Pager below it). */
const TABLE_PAGE = 20

export function ProductsTable({ rows, initial }: { rows: ProductRow[]; initial: string }) {
  const [sort, setSort] = useState(COLS.some((c) => c.key === initial) ? initial : 'views')
  const [page, setPage] = useState(1)
  const max = useMemo(
    () => Object.fromEntries(COLS.map((c) => [c.key, Math.max(1, ...rows.map(c.v))])),
    [rows],
  )
  const col = COLS.find((c) => c.key === sort)!
  const sorted = useMemo(() => [...rows].sort((a, b) => col.v(b) - col.v(a)), [rows, col])
  const list = sorted.slice((page - 1) * TABLE_PAGE, page * TABLE_PAGE)

  return (
    <div className="orders-list__scroll">
      <table className="orders-list__plain an-table">
        <thead>
          <tr>
            <th>Товар</th>
            {COLS.map((c) => (
              <th
                aria-sort={c.key === sort ? 'descending' : 'none'}
                className={`is-num${c.key === sort ? ' is-on' : ''}`}
                key={c.key}
              >
                <button
                  onClick={() => {
                    setSort(c.key)
                    setPage(1)
                  }}
                  title="Упорядкувати за цією колонкою"
                  type="button"
                >
                  {c.label}
                  <i aria-hidden>▼</i>
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {list.map((r) => (
            <tr className="is-static" key={r.id}>
              <td>
                <a className="an-product" href={`/admin/collections/products/${r.id}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {r.image ? <img alt="" src={r.image} /> : <span />}
                  {r.title}
                </a>
              </td>
              {COLS.map((c) => {
                const v = c.v(r)
                if (c.rate) {
                  if (v < 0)
                    return (
                      <td className="is-num an-muted" key={c.key}>
                        —
                      </td>
                    )
                  const tone = v < c.rate[0] ? 'is-bad' : v >= c.rate[1] ? 'is-good' : 'is-warn'
                  return (
                    <td className="is-num" key={c.key}>
                      <span className={`an-pill ${tone}`}>{v}%</span>
                    </td>
                  )
                }
                return (
                  <td className="is-num" key={c.key}>
                    <span className="an-cell">
                      {c.key === 'bought' ? <b>{v}</b> : v}
                      <u>
                        <s style={{ width: `${(v / max[c.key]) * 100}%` }} />
                      </u>
                      {c.key === 'bought' && r.orders > 0 && <small>{r.orders} замовл.</small>}
                    </span>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="orders-list__empty">Даних за період ще немає.</p>}
      {rows.length > TABLE_PAGE && (
        <Pager onPage={setPage} page={page} perPage={TABLE_PAGE} total={rows.length} />
      )}
    </div>
  )
}
