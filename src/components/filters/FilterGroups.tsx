// The filter groups drawn by the manager's setup (lib/filterConfig, «Фільтри каталогу»), shared by the desktop
// column and the phone sheet (./ProductFilters):
// - lists (brand, category, form, purpose, features) as checkboxes, chips or tiles with an icon / wordmark;
//   options with no products under the current choice are greyed with «0» (or hidden, by the setup), options
//   that change nothing hide, the first N show and the rest under «Показати ще», 10+ options get a search box;
// - «В наявності» / «Зі знижкою» as switches or checkboxes, rating as stars (one choice), price as the slider
//   with a histogram of the products' prices and ready ranges (./PriceRange).
// The pieces (Group, Fold, CheckRow) are ./FilterPieces; chips, swatches and icon tiles are ./FilterOptions.
// Inside BareGroups (the top bar's dropdowns) a group draws only its body: the bar's button is its heading.
'use client'

import { Search } from 'lucide-react'
import React, { useState } from 'react'

import type { FilterGroupConfig } from '@/lib/filterConfig'
import type { FilterSelection, Option } from '@/lib/productFilters'
import { cn } from '@/utilities/cn'

import { PriceRange } from './PriceRange'

import { CheckRow, Fold, Group } from './FilterPieces'
import { ChipOpt, SwatchOpt, TileOpt } from './FilterOptions'

export { BareGroups, CheckRow, Fold, Group } from './FilterPieces'

type Sel = FilterSelection

/** One option as the UI sees it. */
export type Opt = {
  value: string
  label: string
  count: number
  chosen: boolean
  image?: string
  swatch?: string
}

/** Options worth listing: chosen, or with products now; zeros greyed (or hidden); options that change nothing hide. */
export function shownOptions(
  options: (Option & { swatch?: string })[],
  counts: Map<string, number>,
  base: Map<string, number>,
  chosen: string[],
  total: number,
  zero: 'grey' | 'hide',
) {
  const out: Opt[] = []
  for (const o of options) {
    const isChosen = chosen.includes(o.value)
    if (!isChosen && !(base.get(o.value) ?? 0)) continue // not in this catalogue at all
    const count = counts.get(o.value) ?? 0
    if (!isChosen && count === 0 && zero === 'hide') continue
    if (!isChosen && !chosen.length && count >= total && total > 0) continue // would change nothing
    out.push({
      value: o.value,
      label: o.label,
      count,
      chosen: isChosen,
      image: o.image,
      swatch: o.swatch,
    })
  }
  // A group where nothing can be picked and nothing is picked: hide it
  return out.some((o) => o.chosen || o.count > 0) ? out : []
}

// ── List groups ─────────────────────────────────────────────────────────────────────────────────────
export function ListGroupView({
  cfg,
  opts,
  onToggle,
  chosenCount,
}: {
  cfg: FilterGroupConfig
  opts: Opt[]
  onToggle: (v: string) => void
  chosenCount: number
}) {
  const [q, setQ] = useState('')
  if (!opts.length) return null
  const searchable = opts.length >= 10 && cfg.display !== 'tiles'
  const list = q ? opts.filter((o) => o.label.toLowerCase().includes(q.toLowerCase())) : opts
  const items = list.map((o) =>
    cfg.display === 'swatches' ? (
      <SwatchOpt key={o.value} o={o} onToggle={onToggle} />
    ) : cfg.display === 'chips' ? (
      <ChipOpt key={o.value} o={o} onToggle={onToggle} />
    ) : cfg.display === 'tiles' ? (
      <TileOpt key={o.value} o={o} onToggle={onToggle} source={cfg.source} />
    ) : (
      <CheckRow
        checked={o.chosen}
        count={o.count}
        key={o.value}
        label={o.label}
        onChange={() => onToggle(o.value)}
      />
    ),
  )
  return (
    <Group collapsed={cfg.collapsed && !chosenCount} count={chosenCount} title={cfg.label}>
      {searchable && (
        <label className="mb-2 flex h-9 items-center gap-2 rounded-lg border bg-background px-2.5 text-sm focus-within:border-primary">
          <Search aria-hidden className="size-3.5 text-muted-foreground" />
          <input
            aria-label={`Знайти: ${cfg.label}`}
            className="min-w-0 flex-1 bg-transparent text-heading placeholder:text-muted-foreground focus:outline-none focus-visible:ring-0! focus-visible:ring-offset-0! [&::-webkit-search-cancel-button]:appearance-none"
            onChange={(e) => setQ(e.target.value)}
            placeholder="Пошук у списку"
            type="search"
            value={q}
          />
        </label>
      )}
      {list.length ? (
        <Fold
          initial={q ? 99 : cfg.initial}
          items={items}
          layout={
            cfg.display === 'chips'
              ? 'chips'
              : cfg.display === 'tiles'
                ? 'tiles'
                : cfg.display === 'swatches'
                  ? 'swatches'
                  : 'rows'
          }
        />
      ) : (
        <p className="py-1 text-sm text-muted-foreground">Нічого не знайшли</p>
      )}
    </Group>
  )
}

export function SwitchRow({
  label,
  checked,
  count,
  onChange,
}: {
  label: string
  checked: boolean
  count: number
  onChange: () => void
}) {
  const off = !checked && count === 0
  return (
    <label
      className={cn(
        'flex cursor-pointer items-center gap-3 py-2 text-sm text-heading',
        off && 'pointer-events-none opacity-45',
      )}
    >
      <span className="flex-1">{label}</span>
      <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
      <input
        checked={checked}
        className="peer sr-only"
        disabled={off}
        onChange={onChange}
        role="switch"
        type="checkbox"
      />
      <span
        aria-hidden
        className={cn(
          'relative h-6 w-10 shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring',
          checked ? 'bg-primary' : 'bg-border',
        )}
      >
        <span
          className={cn(
            'absolute top-0.75 left-0.75 size-4.5 rounded-full bg-background shadow transition-transform',
            checked && 'translate-x-4',
          )}
        />
      </span>
    </label>
  )
}

export function StarsGroup({
  cfg,
  s,
  counts,
  set,
}: {
  cfg: FilterGroupConfig
  s: Sel
  counts: { r4: number; r3: number }
  set: (s: Sel) => void
}) {
  const rows: [number | undefined, string, number | null][] = [
    [4, '★★★★☆', counts.r4],
    [3, '★★★☆☆', counts.r3],
    [undefined, 'Будь-який', null],
  ]
  return (
    <Group collapsed={cfg.collapsed && !s.rating} count={s.rating ? 1 : 0} title={cfg.label}>
      <div className="grid gap-0.5" role="radiogroup">
        {rows.map(([v, stars, n]) => {
          const on = s.rating === v
          const off = !on && n === 0
          return (
            <label
              className={cn(
                'flex cursor-pointer items-center gap-2.5 py-1.5 text-sm',
                off && 'pointer-events-none opacity-45',
              )}
              key={stars}
            >
              <input
                checked={on}
                className="peer sr-only"
                disabled={off}
                name="rating"
                onChange={() => set({ ...s, rating: v })}
                type="radio"
              />
              <span
                aria-hidden
                className={cn(
                  'grid size-4.5 place-items-center rounded-full border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring',
                  on ? 'border-primary' : 'border-input',
                )}
              >
                {on && <span className="size-2.5 rounded-full bg-primary" />}
              </span>
              {v ? (
                <span>
                  <span className="tracking-[1px] text-[#d89b00]">{stars}</span>{' '}
                  <span className="text-foreground">і вище</span>
                </span>
              ) : (
                <span className="text-foreground">{stars}</span>
              )}
              {n != null && (
                <span className="ml-auto text-xs text-muted-foreground tabular-nums">{n}</span>
              )}
            </label>
          )
        })}
      </div>
    </Group>
  )
}

export function PriceGroup({
  cfg,
  s,
  set,
  floor,
  ceil,
  prices,
}: {
  cfg: FilterGroupConfig
  s: Sel
  set: (s: Sel) => void
  floor: number
  ceil: number
  prices: number[]
}) {
  if (ceil <= floor) return null
  return (
    <Group
      collapsed={cfg.collapsed && s.min == null && s.max == null}
      count={s.min != null || s.max != null ? 1 : 0}
      title={cfg.label}
    >
      {/* Ready ranges here only when they are not already in the quick chips above the grid */}
      <PriceRange
        ceil={ceil}
        floor={floor}
        max={s.max}
        min={s.min}
        onCommit={(min, max) => set({ ...s, min, max })}
        presets={!cfg.quick}
        prices={prices}
      />
    </Group>
  )
}

// ── Pieces ──────────────────────────────────────────────────────────────────────────────────────────
