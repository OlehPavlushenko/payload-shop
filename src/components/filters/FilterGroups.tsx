// The filter groups drawn by the manager's setup (lib/filterConfig, «Фільтри каталогу»), shared by the desktop
// column and the phone sheet (./ProductFilters):
// - lists (brand, category, form, purpose, features) as checkboxes, chips or tiles with an icon / wordmark;
//   options with no products under the current choice are greyed with «0» (or hidden, by the setup), options
//   that change nothing hide, the first N show and the rest under «Показати ще», 10+ options get a search box;
// - «В наявності» / «Зі знижкою» as switches or checkboxes, rating as stars (one choice), price as the slider
//   with a histogram of the products' prices and ready ranges (./PriceRange).
// The pieces (Group, Fold, CheckRow) and lucide icons for «Для чого» and «Форма випуску» tiles live here too.
// Inside BareGroups (the top bar's dropdowns) a group draws only its body: the bar's button is its heading.
'use client'

import {
  Apple,
  Brain,
  ChevronDown,
  CookingPot,
  Droplet,
  Gift,
  Heart,
  Hourglass,
  Leaf,
  type LucideIcon,
  Moon,
  Package,
  Pill,
  Scale,
  Search,
  Shield,
  Shirt,
  Smile,
  Sparkles,
  SprayCan,
  Sprout,
  User,
  Wheat,
  Zap,
} from 'lucide-react'
import React, { createContext, useContext, useState } from 'react'

import type { FilterGroupConfig } from '@/lib/filterConfig'
import type { FilterSelection, Option } from '@/lib/productFilters'
import { cn } from '@/utilities/cn'

import { PriceRange } from './PriceRange'
import { sizedImage } from '@/utilities/sizedImage'

type Sel = FilterSelection

const ICONS: Record<string, LucideIcon> = {
  // Для чого
  immunity: Shield,
  detox: Leaf,
  energy: Zap,
  digestion: Apple,
  weight: Scale,
  calm: Moon,
  brain: Brain,
  heart: Heart,
  men: User,
  skin: Sparkles,
  antiage: Hourglass,
  body: Droplet,
  teeth: Smile,
  cleaning: SprayCan,
  laundry: Shirt,
  kitchen: CookingPot,
  // Форма випуску
  capsules: Pill,
  powder: Package,
  sachets: Package,
  liquid: Droplet,
  cream: Droplet,
  gel: Droplet,
  scrub: Sparkles,
  spray: SprayCan,
  paste: Smile,
  grains: Wheat,
  set: Gift,
  other: Sprout,
}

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
        <label className="mb-2 flex h-9 items-center gap-2 rounded-(--radius) border bg-background px-2.5 text-sm focus-within:border-primary">
          <Search aria-hidden className="size-3.5 text-muted-foreground" />
          <input
            aria-label={`Знайти: ${cfg.label}`}
            className="min-w-0 flex-1 bg-transparent text-heading placeholder:text-muted-foreground focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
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

function ChipOpt({ o, onToggle }: { o: Opt; onToggle: (v: string) => void }) {
  const off = !o.chosen && o.count === 0
  return (
    <button
      aria-pressed={o.chosen}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] transition-colors',
        o.chosen
          ? 'border-heading bg-heading text-background'
          : 'bg-card text-heading hover:border-heading',
        off && 'pointer-events-none opacity-40',
      )}
      disabled={off}
      onClick={() => onToggle(o.value)}
      type="button"
    >
      {o.label}
      <span
        className={cn(
          'text-[11px] tabular-nums',
          o.chosen ? 'opacity-70' : 'text-muted-foreground',
        )}
      >
        {o.count}
      </span>
    </button>
  )
}

// A colour as a pill: the colour dot, the name and the count in one line (like the chips); the chosen one dark
function SwatchOpt({ o, onToggle }: { o: Opt; onToggle: (v: string) => void }) {
  const off = !o.chosen && o.count === 0
  return (
    <button
      aria-pressed={o.chosen}
      className={cn(
        'inline-flex h-9 items-center gap-2 rounded-full border pr-3 pl-1.5 text-[13px] transition-colors',
        o.chosen
          ? 'border-heading bg-heading text-background'
          : 'bg-card text-heading hover:border-heading',
        off && 'pointer-events-none opacity-40',
      )}
      disabled={off}
      onClick={() => onToggle(o.value)}
      type="button"
    >
      <span
        aria-hidden
        className={cn(
          'size-6 shrink-0 rounded-full border',
          o.chosen ? 'border-background/60' : 'border-black/10',
        )}
        style={{ background: o.swatch ?? 'linear-gradient(135deg, #eee 50%, #bbb 50%)' }}
      />
      {o.label}
      <span
        className={cn(
          'text-[11px] tabular-nums',
          o.chosen ? 'opacity-70' : 'text-muted-foreground',
        )}
      >
        {o.count}
      </span>
    </button>
  )
}

function TileOpt({
  o,
  onToggle,
  source,
}: {
  o: Opt
  onToggle: (v: string) => void
  source: string
}) {
  const off = !o.chosen && o.count === 0
  const Icon = ICONS[o.value]
  return (
    <button
      aria-pressed={o.chosen}
      className={cn(
        'relative flex min-h-17 flex-col items-start justify-between gap-2 rounded-[calc(var(--radius)*1.2)] border p-2.5 text-left text-[13px] leading-tight font-medium text-heading transition-colors',
        o.chosen
          ? 'border-primary bg-primary/10 shadow-[inset_0_0_0_1px_var(--color-primary)]'
          : 'bg-card hover:border-primary/60',
        off && 'pointer-events-none opacity-40',
      )}
      disabled={off}
      onClick={() => onToggle(o.value)}
      type="button"
    >
      {o.image ? (
        // A brand logo, its name for screen readers
        <>
          <span className="self-end text-[11px] font-normal text-muted-foreground tabular-nums">
            {o.count}
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            alt={o.label}
            className="h-7 w-full object-contain object-left dark:invert"
            loading="lazy"
            src={sizedImage(o.image, 256)}
          />
        </>
      ) : Icon ? (
        <>
          <Icon
            aria-hidden
            className={cn('size-4.5', o.chosen ? 'text-primary' : 'text-muted-foreground')}
            strokeWidth={1.8}
          />
          <span className="flex w-full items-end justify-between gap-1">
            <span>{o.label}</span>
            <span className="text-[11px] font-normal text-muted-foreground tabular-nums">
              {o.count}
            </span>
          </span>
        </>
      ) : (
        // No icon (a brand without a logo): the name as a wordmark, the count in the corner
        <>
          <span className="self-end text-[11px] font-normal text-muted-foreground tabular-nums">
            {o.count}
          </span>
          <span
            className={cn(
              'text-[12px] leading-tight font-bold tracking-[0.06em] uppercase',
              source === 'brand' ? 'text-heading' : '',
            )}
          >
            {o.label}
          </span>
        </>
      )}
    </button>
  )
}

// ── Yes / no groups and rating ──────────────────────────────────────────────────────────────────────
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
/** True inside a top-bar dropdown: groups draw their body only. */
export const BareGroups = createContext(false)

export function Group({
  title,
  count,
  collapsed,
  children,
}: {
  title: string
  count: number
  collapsed?: boolean
  children: React.ReactNode
}) {
  const bare = useContext(BareGroups)
  if (bare) return <div>{children}</div>
  return (
    <details className="group/f border-b last:border-b-0" open={!collapsed}>
      <summary className="flex cursor-pointer list-none items-center gap-2 py-3.5 text-sm font-semibold text-heading select-none [&::-webkit-details-marker]:hidden">
        {title}
        {count > 0 && (
          <span className="grid h-5 min-w-5 place-items-center rounded-full bg-secondary px-1 text-[11px] text-heading">
            {count}
          </span>
        )}
        <ChevronDown
          aria-hidden
          className="ml-auto size-4 text-muted-foreground transition-transform group-open/f:rotate-180"
        />
      </summary>
      <div className="pb-4">{children}</div>
    </details>
  )
}

export function Fold({
  items,
  initial = 6,
  layout = 'rows',
}: {
  items: React.ReactNode[]
  initial?: number
  layout?: 'rows' | 'chips' | 'tiles' | 'swatches'
}) {
  const [all, setAll] = useState(false)
  const extra = items.length - initial
  const shown = all || extra <= 1 ? items : items.slice(0, initial)
  return (
    <>
      {layout === 'rows' ? (
        <ul className="grid gap-0.5">
          {shown.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      ) : (
        <div
          className={
            layout === 'tiles'
              ? 'grid grid-cols-2 gap-2'
              : layout === 'swatches'
                ? 'flex flex-wrap gap-2'
                : 'flex flex-wrap gap-1.5'
          }
        >
          {shown}
        </div>
      )}
      {extra > 1 && (
        <button
          className="mt-2 text-[13px] font-medium text-primary underline-offset-4 hover:underline"
          onClick={() => setAll(!all)}
          type="button"
        >
          {all ? 'Згорнути' : `Показати ще ${extra}`}
        </button>
      )}
    </>
  )
}

export function CheckRow({
  checked,
  label,
  count,
  onChange,
}: {
  checked: boolean
  label: string
  count: number
  onChange: () => void
}) {
  const off = count === 0 && !checked
  return (
    <label
      className={cn(
        'flex cursor-pointer items-center gap-2.5 py-1.5 text-sm text-foreground hover:text-heading',
        off && 'pointer-events-none opacity-45',
      )}
    >
      <input
        checked={checked}
        className="peer sr-only"
        disabled={off}
        onChange={onChange}
        type="checkbox"
      />
      <span
        aria-hidden
        className={cn(
          'grid size-4.5 shrink-0 place-items-center rounded-[5px] border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring',
          checked
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-input bg-background',
        )}
      >
        {checked && (
          <svg
            className="size-3"
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
            viewBox="0 0 24 24"
          >
            <path d="M5 12l5 5L20 7" />
          </svg>
        )}
      </span>
      <span className="flex-1 leading-snug">{label}</span>
      <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
    </label>
  )
}
