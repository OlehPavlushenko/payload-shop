// The speed counters on the server: recordSpeed adds one page opening's metrics to SpeedStats (POST /next/track), an
// atomic SQLite upsert as lib/analytics.server does; speedReport reads a period and the one before it for «Аналітика →
// Швидкість сайту»: each metric by day and device, by kind of page, the slower stretches and the days of updates.
// Uses lib/speed, lib/db/sqlite.server (the Local API elsewhere), lib/dates.
import { sql } from '@payloadcms/db-sqlite'
import type { Payload } from 'payload'

import { kyivDay } from '@/lib/dates'
import { drizzleOf, sqliteOf } from '@/lib/db/sqlite.server'

import {
  BUCKETS,
  bucketOf,
  DEVICE_KEYS,
  METRIC_KEYS,
  METRICS,
  p75,
  PAGE_KEYS,
  speedDrops,
  type DayValue,
  type SpeedDevice,
  type SpeedDrop,
  type SpeedMetric,
  type SpeedPage,
} from './speed'

export type SpeedEvent = {
  type: 'speed'
  metric: SpeedMetric
  value: number
  page: SpeedPage
  device: SpeedDevice
}

const B = Array.from({ length: BUCKETS }, (_, i) => `b${i}`)

export async function recordSpeed(payload: Payload, events: SpeedEvent[]) {
  const day = kyivDay()
  const db = drizzleOf(payload)
  // «1.2.0+e521057»: an update without a new release number is still an update
  const version = `${process.env.SHOP_VERSION ?? ''}+${process.env.SHOP_COMMIT ?? ''}`
    .replace(/[^\w.+-]/g, '')
    .slice(0, 40)
  const done = new Set<string>()
  for (const e of events.slice(0, METRIC_KEYS.length)) {
    const { value } = e
    if (
      // One opening has each metric once
      done.has(e.metric) ||
      typeof value !== 'number' ||
      !METRIC_KEYS.includes(e.metric) ||
      !PAGE_KEYS.includes(e.page) ||
      !DEVICE_KEYS.includes(e.device) ||
      !Number.isFinite(value) ||
      value < 0
    )
      continue
    done.add(e.metric)
    const col = `b${bucketOf(e.metric, value)}`
    const values = B.map((b) => (b === col ? 1 : 0)).join(', ')
    // Every word here comes from the fixed lists above or the server; the number only chose the bucket
    await db.run(
      sql.raw(
        `INSERT INTO speed_stats (key, day, page, device, metric, version, n, ${B.join(', ')}) VALUES ('${day}:${e.page}:${e.device}:${e.metric}', '${day}', '${e.page}', '${e.device}', '${e.metric}', '${version}', 1, ${values}) ON CONFLICT(key) DO UPDATE SET n = COALESCE(n, 0) + 1, ${col} = COALESCE(${col}, 0) + 1, version = excluded.version`,
      ),
    )
  }
}

type Row = {
  day: string
  page: string
  device: string
  metric: string
  version?: string | null
} & Record<string, unknown>

async function rowsSince(payload: Payload, day: string): Promise<Row[]> {
  const db = sqliteOf(payload)
  if (db)
    try {
      return await db.all<Row>(sql`select * from speed_stats where day >= ${day} order by day`)
    } catch (err) {
      payload.logger.warn({ err, msg: 'speed: the SQL read failed, using the Local API' })
    }
  const { docs } = await payload.find({
    collection: 'speed-stats',
    where: { day: { greater_than_equal: day } },
    pagination: false,
    depth: 0,
    sort: 'day',
    overrideAccess: true,
  })
  return docs as unknown as Row[]
}

const buckets = (rows: Row[]) => B.map((b) => rows.reduce((s, r) => s + (Number(r[b]) || 0), 0))
const count = (rows: Row[]) => rows.reduce((s, r) => s + (Number(r.n) || 0), 0)

export type SpeedValue = { value: number | null; prev: number | null; n: number }
export type SpeedReport = {
  /** Page openings measured in the period. */
  n: number
  byDevice: Record<SpeedDevice, Record<SpeedMetric, SpeedValue & { days: (number | null)[] }>>
  pages: {
    page: SpeedPage
    device: SpeedDevice
    n: number
    values: Record<SpeedMetric, SpeedValue>
  }[]
  drops: (SpeedDrop & {
    metric: SpeedMetric
    page: SpeedPage
    device: SpeedDevice
    release: string | null
  })[]
  releases: { day: string; version: string }[]
}

/** Days read before the period for the drops: what was normal before a long slow stretch, and the updates then. */
const HISTORY = 45
const shiftDay = (day: string, by: number) =>
  new Date(Date.parse(`${day}T12:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10)

/** The period's days (oldest first) against the days before them. */
export async function speedReport(
  payload: Payload,
  days: string[],
  prevDays: string[],
): Promise<SpeedReport> {
  const early = shiftDay(days[0], -HISTORY)
  const rows = await rowsSince(payload, early < prevDays[0] ? early : prevDays[0])
  const cur = rows.filter((r) => r.day >= days[0])
  const old = rows.filter((r) => r.day >= prevDays[0] && r.day < days[0])
  const seen = [...new Set(rows.map((r) => r.day))]

  // The day a new version was first seen; the first one known is no update
  const releases: { day: string; version: string }[] = []
  // (on the day itself some rows still carry the old one)
  const known = new Set<string>()
  for (const r of rows) {
    if (!r.version || known.has(r.version)) continue
    if (known.size) releases.push({ day: r.day, version: r.version.split('+')[0] })
    known.add(r.version)
  }

  const of = (list: Row[], metric: SpeedMetric, device: SpeedDevice, page?: SpeedPage) =>
    list.filter((r) => r.metric === metric && r.device === device && (!page || r.page === page))
  const value = (metric: SpeedMetric, device: SpeedDevice, page?: SpeedPage): SpeedValue => {
    const now = of(cur, metric, device, page)
    return {
      value: p75(metric, buckets(now)),
      prev: p75(metric, buckets(of(old, metric, device, page))),
      n: count(now),
    }
  }
  const perMetric = <T>(f: (m: SpeedMetric) => T) =>
    Object.fromEntries(METRIC_KEYS.map((m) => [m, f(m)])) as Record<SpeedMetric, T>
  const byDay = (list: Row[]) => {
    const m = new Map<string, Row[]>()
    for (const r of list) m.set(r.day, [...(m.get(r.day) ?? []), r])
    return m
  }

  const byDevice = Object.fromEntries(
    DEVICE_KEYS.map((device) => [
      device,
      perMetric((m) => {
        const on = byDay(of(cur, m, device))
        return { ...value(m, device), days: days.map((d) => p75(m, buckets(on.get(d) ?? []))) }
      }),
    ]),
  ) as SpeedReport['byDevice']

  const pages: SpeedReport['pages'] = []
  const drops: SpeedReport['drops'] = []
  for (const page of PAGE_KEYS)
    for (const device of DEVICE_KEYS) {
      const values = perMetric((m) => value(m, device, page))
      const n = Math.max(...METRIC_KEYS.map((m) => values[m].n))
      if (!n) continue
      pages.push({ page, device, n, values })
      for (const metric of METRIC_KEYS) {
        const on = byDay(of(rows, metric, device, page))
        const series: DayValue[] = seen.map((day) => ({
          day,
          value: p75(metric, buckets(on.get(day) ?? [])),
          n: count(on.get(day) ?? []),
        }))
        for (const d of speedDrops(metric, series))
          if (d.to >= days[0]) {
            // An update that day or the day before is the first thing to look at
            const near = releases.findLast(
              (r) => r.day === d.from || r.day === shiftDay(d.from, -1),
            )
            drops.push({ ...d, metric, page, device, release: near?.version ?? null })
          }
      }
    }
  // The latest first, then the ones furthest from «good»
  drops.sort(
    (a, b) =>
      b.to.localeCompare(a.to) ||
      b.value / METRICS[b.metric].good - a.value / METRICS[a.metric].good,
  )
  return {
    n: count(cur.filter((r) => r.metric === 'TTFB')),
    byDevice,
    pages,
    drops: drops.slice(0, 6),
    releases: releases.filter((r) => r.day >= days[0]),
  }
}
