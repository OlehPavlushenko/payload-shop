// The interactive top of «Швидкість сайту» (client): phones or computers, four metric cards (the value, a verdict,
// the change against the period before — less is better), and the chosen metric by day: the line, the «good» limit
// dashed, the days of updates marked, a tooltip under the pointer. Days without visitors leave a gap. Hand-written
// SVG like ./Interactive (its helpers); limits and texts from lib/speed.
'use client'

import React, { useEffect, useRef, useState } from 'react'

import { DEVICE_KEYS, DEVICES, gradeOf, METRIC_KEYS, METRICS, speedText } from '@/lib/speed'
import { kyivDate } from '@/lib/admin/format'
import type { SpeedDevice, SpeedMetric } from '@/lib/speed'
import type { SpeedReport } from '@/lib/speed.server'

import { dayLabel, dayLabelShown, niceStep } from './Interactive'

const VERDICT = {
  good: { text: 'Добре', cls: 'is-good' },
  fair: { text: 'Потребує уваги', cls: 'is-warn' },
  poor: { text: 'Повільно', cls: 'is-bad' },
} as const

type Value = SpeedReport['byDevice'][SpeedDevice][SpeedMetric]

function Change({ v }: { v: Value }) {
  if (v.value === null || !v.prev) return <span className="an-delta is-none">—</span>
  const d = Math.round(((v.value - v.prev) / v.prev) * 100)
  // A few percent is noise, not a change
  if (Math.abs(d) < 5) return <span className="an-delta is-none">без змін</span>
  return (
    <span
      className={`an-delta ${d < 0 ? 'is-up' : 'is-down'}`}
      title="Порівняно з попереднім періодом"
    >
      на {Math.abs(d)}% {d < 0 ? 'краще' : 'гірше'}
    </span>
  )
}

export function SpeedPanel({
  byDevice,
  days,
  releases,
}: {
  byDevice: SpeedReport['byDevice']
  days: string[]
  releases: SpeedReport['releases']
}) {
  const [device, setDevice] = useState<SpeedDevice>('phone')
  const [metric, setMetric] = useState<SpeedMetric>('LCP')
  const info = METRICS[metric]
  return (
    <>
      <div aria-label="Пристрій" className="an-seg an-seg--start" role="group">
        {DEVICE_KEYS.map((d) => (
          <button aria-pressed={d === device} key={d} onClick={() => setDevice(d)} type="button">
            {DEVICES[d]}
          </button>
        ))}
      </div>
      <div className="an-kpis">
        {METRIC_KEYS.map((m) => {
          const v = byDevice[device][m]
          const verdict = v.value === null ? null : VERDICT[gradeOf(m, v.value)]
          return (
            <button
              aria-pressed={m === metric}
              className={`an-kpi an-kpi--speed${m === metric ? ' is-on' : ''}`}
              key={m}
              onClick={() => setMetric(m)}
              type="button"
            >
              <span className="an-kpi__label">{METRICS[m].label}</span>
              <span className="an-kpi__row">
                <b>{v.value === null ? '—' : speedText(m, v.value)}</b>
                <Change v={v} />
              </span>
              <span>
                <span className={`an-pill ${verdict?.cls ?? ''}`}>
                  {verdict?.text ?? 'Ще немає даних'}
                </span>
              </span>
              <span className="an-kpi__label">{METRICS[m].hint}</span>
            </button>
          )
        })}
      </div>
      <section className="an-card">
        <header className="an-card__head">
          <div>
            <h2>{info.label} по днях</h2>
            <p>
              {info.hint}. Добре — до {speedText(metric, info.good)}, повільно — понад{' '}
              {speedText(metric, info.poor)}.
            </p>
          </div>
          <div className="an-legend">
            <span>
              <i /> {DEVICES[device].toLowerCase()}
            </span>
            <span>
              <i className="is-prev" /> межа «добре»
            </span>
            {releases.length > 0 && (
              <span>
                <i className="is-release" /> оновлення сайту
              </span>
            )}
          </div>
        </header>
        <SpeedChart
          days={days}
          metric={metric}
          releases={releases}
          series={byDevice[device][metric].days}
        />
      </section>
    </>
  )
}

const H = 240
const [L, R, T, B] = [64, 12, 12, 28]

function SpeedChart({
  metric,
  days,
  series,
  releases,
}: {
  metric: SpeedMetric
  days: string[]
  series: (number | null)[]
  releases: SpeedReport['releases']
}) {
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

  const n = days.length
  const { good } = METRICS[metric]
  const top = Math.max(good * 1.2, ...series.map((v) => v ?? 0))
  const step = niceStep(top / 4)
  const max = step * 4
  const x = (i: number) => L + (n > 1 ? (i / (n - 1)) * (W - L - R) : (W - L - R) / 2)
  const y = (v: number) => T + (1 - v / max) * (H - T - B)
  // A day without visitors breaks the line; a day alone between two such days is a dot
  const line = series
    .map((v, i) =>
      v === null
        ? ''
        : `${i && series[i - 1] !== null ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`,
    )
    .join(' ')
  const alone = series.flatMap((v, i) =>
    v !== null && (series[i - 1] ?? null) === null && (series[i + 1] ?? null) === null ? [i] : [],
  )
  const labelEvery = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((W - L) / 90))))
  const updates = releases.map((r) => ({ ...r, at: days.indexOf(r.day) })).filter((r) => r.at >= 0)
  const h = hover
  const value = h === null ? null : series[h]
  const update = h === null ? undefined : updates.findLast((r) => r.at === h)

  return (
    <div className="an-chart" ref={box}>
      <svg aria-label={`${METRICS[metric].label} по днях`} height={H} role="img" width={W}>
        {[0, 1, 2, 3, 4].map((t) => (
          <g key={t}>
            <line className="an-chart__grid" x1={L} x2={W - R} y1={y(step * t)} y2={y(step * t)} />
            <text className="an-chart__axis" textAnchor="end" x={L - 8} y={y(step * t) + 4}>
              {t ? speedText(metric, step * t) : '0'}
            </text>
          </g>
        ))}
        {days.map((d, i) =>
          dayLabelShown(i, n, labelEvery, x) ? (
            <text
              className="an-chart__axis"
              key={d}
              textAnchor={i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}
              x={x(i)}
              y={H - 8}
            >
              {dayLabel(d)}
            </text>
          ) : null,
        )}
        {updates.map((r) => (
          <line
            className="an-chart__release"
            key={`${r.day}${r.version}`}
            x1={x(r.at)}
            x2={x(r.at)}
            y1={T}
            y2={H - B}
          />
        ))}
        <line className="an-chart__prev" x1={L} x2={W - R} y1={y(good)} y2={y(good)} />
        <path className="an-chart__line" d={line} />
        {alone.map((i) => (
          <circle className="an-chart__dot" cx={x(i)} cy={y(series[i]!)} key={i} r={3.5} />
        ))}
        {h !== null && (
          <>
            <line className="an-chart__cross" x1={x(h)} x2={x(h)} y1={T} y2={H - B} />
            {value !== null && <circle className="an-chart__dot" cx={x(h)} cy={y(value)} r={5} />}
          </>
        )}
        <rect
          fill="transparent"
          height={H}
          onPointerLeave={() => setHover(null)}
          onPointerMove={(e) => {
            const r = e.currentTarget.ownerSVGElement!.getBoundingClientRect()
            const at = Math.round(((e.clientX - r.left - L) / (W - L - R)) * (n - 1))
            setHover(Math.max(0, Math.min(n - 1, at)))
          }}
          width={W - L - R}
          x={L}
          y={0}
        />
      </svg>
      {h !== null && (
        <div
          className="an-chart__tip"
          style={{
            left: Math.min(Math.max(x(h), 100), W - 100),
            top: Math.max(64, y(value ?? max / 2)),
          }}
        >
          <b>{kyivDate(days[h], 'long')}</b>
          <span>{value === null ? 'Не було відвідувачів' : speedText(metric, value)}</span>
          {update && <span>Оновлення сайту v{update.version}</span>}
        </div>
      )}
    </div>
  )
}
