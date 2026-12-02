// Price filter: a two-thumb slider over the current products' price range and «від / до» fields (plain text
// with a numeric keyboard — no number spinners; the placeholders are the real lowest and highest prices).
// Dragging moves the numbers live; the filter applies on release (pointer up / key up), the fields on blur or
// Enter. An empty end or an end at the range's edge means «no limit». Client component, styles in Tailwind
// (the thumbs in ./filters.css).
'use client'

import React, { useEffect, useState } from 'react'

import './filters.css'

type Props = {
  floor: number
  ceil: number
  min?: number
  max?: number
  onCommit: (min: number | undefined, max: number | undefined) => void
}

const digits = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 7)
  return d === '' ? undefined : Number(d)
}

export function PriceRange({ floor, ceil, min, max, onCommit }: Props) {
  const [lo, setLo] = useState<number | undefined>(min)
  const [hi, setHi] = useState<number | undefined>(max)
  useEffect(() => {
    setLo(min)
    setHi(max)
  }, [min, max])

  const span = Math.max(1, ceil - floor)
  const loV = Math.min(Math.max(lo ?? floor, floor), ceil)
  const hiV = Math.max(Math.min(hi ?? ceil, ceil), floor)
  const pos = (v: number) => ((v - floor) / span) * 100

  const commit = (a = lo, b = hi) => {
    let x = a != null && a > floor ? a : undefined
    let y = b != null && b < ceil ? b : undefined
    if (x != null && y != null && x > y) [x, y] = [y, x]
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
          className="h-10 w-full rounded-[var(--radius)] border border-input bg-background pr-7 pl-9 text-sm text-heading tabular-nums placeholder:text-muted-foreground/70 focus:border-primary focus:outline-none"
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
        <span aria-hidden className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-sm text-muted-foreground">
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

  return (
    <div className="grid gap-4">
      <div className="price-range relative h-5">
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
    </div>
  )
}
