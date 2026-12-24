// Price filter: a two-thumb slider over the current products' price range and «від / до» fields (plain text
// with a numeric keyboard — no number spinners; the placeholders are the real lowest and highest prices).
// Dragging moves the numbers live; the filter applies on release (pointer up / key up), the fields on blur or
// Enter. An empty end or an end at the range's edge means «no limit». Above the slider a histogram of the
// products' prices (bars inside the chosen range in the accent colour), under the fields ready ranges
// (pricePresets, also the quick chips'). Client component, styles in Tailwind (the thumbs in ./filters.css).
'use client'

import React, { useState } from 'react'

import { cn } from '@/utilities/cn'

import './filters.css'

type Props = {
  floor: number
  ceil: number
  min?: number
  max?: number
  onCommit: (min: number | undefined, max: number | undefined) => void
  /** The products' prices: the histogram and the ready ranges. */
  prices?: number[]
  /** Show the ready ranges under the fields. */
  presets?: boolean
}

const BARS = 16

// ── Price presets (quick chips): three ranges around the thirds of the prices, rounded nicely ──────────
const nice = (v: number) => (v < 500 ? Math.round(v / 50) * 50 : Math.round(v / 100) * 100)
export function pricePresets(prices: number[]): { label: string; min?: number; max?: number }[] {
  const p = [...prices].sort((a, b) => a - b)
  if (p.length < 6) return []
  const a = nice(p[Math.floor(p.length / 3)])
  const b = nice(p[Math.floor((p.length * 2) / 3)])
  if (!a || b <= a) return []
  return [
    { label: `До ${a} ₴`, max: a },
    { label: `${a}–${b} ₴`, min: a, max: b },
    { label: `Від ${b} ₴`, min: b },
  ]
}

const digits = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 7)
  return d === '' ? undefined : Number(d)
}

export function PriceRange({
  floor,
  ceil,
  min,
  max,
  onCommit,
  prices = [],
  presets: withPresets = true,
}: Props) {
  const [lo, setLo] = useState<number | undefined>(min)
  const [hi, setHi] = useState<number | undefined>(max)
  // The applied range changed (the URL): the fields follow it (adjusted while rendering, not in an effect)
  const [appliedRange, setAppliedRange] = useState([min, max])
  if (appliedRange[0] !== min || appliedRange[1] !== max) {
    setAppliedRange([min, max])
    setLo(min)
    setHi(max)
  }

  const span = Math.max(1, ceil - floor)
  const loV = Math.min(Math.max(lo ?? floor, floor), ceil)
  const hiV = Math.max(Math.min(hi ?? ceil, ceil), floor)
  const pos = (v: number) => ((v - floor) / span) * 100

  const commit = (a = lo, b = hi) => {
    let x = a != null && a > floor ? a : undefined
    let y = b != null && b < ceil ? b : undefined
    if (x != null && y != null && x > y) [x, y] = [y, x]
    // A price outside the range means «no limit»: the field shows that (the range's edge as the placeholder)
    // instead of keeping a number that silently did nothing
    setLo(x)
    setHi(y)
    if (x === min && y === max) return
    onCommit(x, y)
  }

  const field = (which: 'lo' | 'hi') => {
    const value = which === 'lo' ? lo : hi
    return (
      <label className="relative block min-w-0 flex-1">
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-xs text-muted-foreground">
          {which === 'lo' ? 'від' : 'до'}
        </span>
        <input
          aria-label={which === 'lo' ? 'Ціна від, гривень' : 'Ціна до, гривень'}
          autoComplete="off"
          className="h-10 w-full rounded-lg border border-input bg-background pr-7 pl-9 text-sm text-heading tabular-nums placeholder:text-muted-foreground focus:border-primary focus:outline-none"
          inputMode="numeric"
          onBlur={() => commit()}
          onChange={(e) => (which === 'lo' ? setLo : setHi)(digits(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              commit()
            }
          }}
          placeholder={String(which === 'lo' ? floor : ceil)}
          type="text"
          value={value ?? ''}
        />
        <span
          aria-hidden
          className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground"
        >
          ₴
        </span>
      </label>
    )
  }

  const thumb = (which: 'lo' | 'hi') => (
    <input
      aria-label={which === 'lo' ? 'Мінімальна ціна' : 'Максимальна ціна'}
      aria-valuetext={`${which === 'lo' ? loV : hiV} ₴`}
      className="price-range__thumb"
      max={ceil}
      min={floor}
      onChange={(e) => {
        const v = Number(e.target.value)
        if (which === 'lo') setLo(Math.min(v, hiV))
        else setHi(Math.max(v, loV))
      }}
      onKeyUp={() => commit()}
      onPointerUp={() => commit()}
      step={1}
      type="range"
      value={which === 'lo' ? loV : hiV}
    />
  )

  // Histogram: how many products fall into each of BARS equal steps between the lowest and highest price
  const bins = Array.from({ length: BARS }, () => 0)
  for (const p of prices)
    bins[Math.min(BARS - 1, Math.max(0, Math.floor(((p - floor) / span) * BARS)))]++
  const tallest = Math.max(1, ...bins)
  // Once shown, the chart keeps its place when a narrow choice leaves few prices (the column moved 44 px)
  const [chart, setChart] = useState(prices.length > 3)
  if (!chart && prices.length > 3) setChart(true)
  const presets = withPresets ? pricePresets(prices) : []

  return (
    <div className="grid gap-4">
      {chart && (
        <div aria-hidden className="-mb-3 flex h-10 items-end gap-0.5 px-2.25">
          {bins.map((n, i) => {
            const from = floor + (span * i) / BARS
            const to = floor + (span * (i + 1)) / BARS
            const inside = to > loV && from < hiV
            return (
              <span
                className={cn(
                  'flex-1 rounded-t-[2px] transition-colors',
                  inside ? 'bg-primary/70' : 'bg-border',
                )}
                key={i}
                style={{ height: n ? `${Math.max(12, (n / tallest) * 100)}%` : '3px' }}
              />
            )
          })}
        </div>
      )}
      {/* 24 px to grab in the place of 20: the negative margin keeps the column where it was */}
      <div className="price-range relative -my-0.5 h-6">
        <div className="absolute inset-x-0 top-1/2 h-1 -translate-y-1/2 rounded-full bg-border" />
        <div
          className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-primary"
          style={{ left: `${pos(loV)}%`, right: `${100 - pos(hiV)}%` }}
        />
        {thumb('lo')}
        {thumb('hi')}
      </div>
      <div className="flex items-center gap-2">
        {field('lo')}
        <span aria-hidden className="text-muted-foreground">
          –
        </span>
        {field('hi')}
      </div>
      {presets.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {presets.map((p) => {
            const on = p.min === min && p.max === max
            return (
              <button
                aria-pressed={on}
                className={cn(
                  'h-7 rounded-full border px-2.5 text-[12px] transition-colors',
                  on
                    ? 'border-heading bg-heading text-background'
                    : 'bg-card text-heading hover:border-heading',
                )}
                key={p.label}
                onClick={() => (on ? onCommit(undefined, undefined) : onCommit(p.min, p.max))}
                type="button"
              >
                {p.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
