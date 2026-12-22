// Site speed (lib/speed): which page a path is, the histogram, the value 75% of visitors get, its text, and the days
// it dropped; the demo shop's histogram edges (scripts/demo-shop/speed.mjs) are the same as the counter's.
import { describe, expect, it } from 'vitest'

import {
  BUCKETS,
  bucketOf,
  gradeOf,
  METRIC_KEYS,
  METRICS,
  p75,
  pageKind,
  speedDrops,
  speedText,
} from '@/lib/speed'

import { EDGES } from '../../scripts/demo-shop/speed.mjs'

const hist = (metric: 'LCP' | 'CLS', values: number[]) => {
  const b = Array<number>(BUCKETS).fill(0)
  for (const v of values) b[bucketOf(metric, v)]++
  return b
}
const day = (i: number) => `2026-11-${String(i + 1).padStart(2, '0')}`

describe('site speed', () => {
  it('knows the kind of page', () => {
    expect(pageKind('/')).toBe('home')
    expect(pageKind('/shop')).toBe('catalog')
    expect(pageKind('/products/omega')).toBe('product')
    expect(pageKind('/checkout')).toBe('checkout')
    expect(pageKind('/checkout/confirm-order')).toBe('checkout')
    expect(pageKind('/shopping-tips')).toBe('other')
  })

  it('every metric has one edge less than buckets, and its limits are edges', () => {
    for (const m of METRIC_KEYS) {
      expect(METRICS[m].edges).toHaveLength(BUCKETS - 1)
      expect(METRICS[m].edges).toContain(METRICS[m].good)
      expect(METRICS[m].edges).toContain(METRICS[m].poor)
    }
    expect(EDGES).toEqual(Object.fromEntries(METRIC_KEYS.map((m) => [m, METRICS[m].edges])))
  })

  it('p75 falls into the right bucket', () => {
    expect(p75('LCP', hist('LCP', []))).toBeNull()
    const v = p75('LCP', hist('LCP', [900, 900, 1200, 1900, 1900, 1900, 1900, 5500]))!
    expect(v).toBeGreaterThan(1500)
    expect(v).toBeLessThanOrEqual(2000)
    // Everything above the last edge: the edge itself, never more
    expect(p75('LCP', hist('LCP', [60000]))).toBe(12000)
    expect(p75('CLS', hist('CLS', [0, 0, 0]))).toBeLessThanOrEqual(0.01)
  })

  it('speaks Ukrainian', () => {
    expect(speedText('LCP', 2140)).toBe('2,1\u00a0с')
    expect(speedText('INP', 184)).toBe('180\u00a0мс')
    expect(speedText('CLS', 0.041)).toBe('0,04')
  })

  it('finds a drop, its length and its worst day', () => {
    const values = [...Array(14).fill(2100), 3600, 3900, 3500, 2100, 2200]
    const days = values.map((value, i) => ({ day: day(i), value, n: 60 }))
    expect(speedDrops('LCP', days)).toEqual([
      { from: day(14), to: day(16), before: 2100, value: 3900 },
    ])
  })

  it('grades the value as it is shown', () => {
    expect(speedText('LCP', 2540)).toBe('2,5\u00a0с')
    expect(gradeOf('LCP', 2540)).toBe('good')
    expect(gradeOf('LCP', 2560)).toBe('fair')
    expect(gradeOf('CLS', 0.104)).toBe('good')
    expect(gradeOf('CLS', 0.3)).toBe('poor')
  })

  it('no drop: one bad day, few visitors, still «good», or no history', () => {
    const calm = Array.from({ length: 14 }, (_, i) => ({ day: day(i), value: 2100, n: 60 }))
    const after = { day: day(15), value: 2100, n: 60 }
    expect(speedDrops('LCP', [...calm, { day: day(14), value: 6000, n: 60 }, after])).toEqual([])
    expect(speedDrops('LCP', [...calm, { day: day(14), value: 6000, n: 3 }])).toEqual([])
    const fast = calm.map((d) => ({ ...d, value: 1000 }))
    expect(speedDrops('LCP', [...fast, { day: day(14), value: 1900, n: 60 }])).toEqual([])
    expect(speedDrops('LCP', [{ day: day(0), value: 9000, n: 60 }])).toEqual([])
  })
})
