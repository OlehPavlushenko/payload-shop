// Product filters' groups as entries (lists, price, stars, switches, variant options) in the manager's order, the
// «Ви обрали» chips, and Panel — the groups one under another (desktop column and phone sheet).
// Uses lib/filterConfig, lib/productFilters, ./FilterGroups.
'use client'

import { X } from 'lucide-react'
import React from 'react'

import { hryvnias } from '@/lib/currency'
import { typeOf, type ListGroup } from '@/lib/filters'
import { FEATURE_OPTIONS, FORM_OPTIONS, PURPOSE_OPTIONS, type Option } from '@/lib/productFilters'
import { cn } from '@/utilities/cn'

import { DEFAULT_FILTERS } from '@/lib/filterConfig'

import {
  CheckRow,
  Group,
  ListGroupView,
  PriceGroup,
  shownOptions,
  StarsGroup,
  SwitchRow,
  type Opt,
} from './FilterGroups'

import { type FiltersData, type Sel } from './filtersState'
import { useCounts } from './useCounts'

export type Chip = { key: string; label: string; next: Sel }
export function chipsOf(s: Sel, data: FiltersData): Chip[] {
  const name = (options: Option[] | undefined, v: string) =>
    options?.find((o) => o.value === v)?.label ?? v
  const drop = (g: ListGroup, v: string): Sel => ({ ...s, [g]: s[g].filter((x) => x !== v) })
  return [
    ...(s.min != null || s.max != null
      ? [
          {
            key: 'price',
            label:
              s.min != null && s.max != null
                ? `${hryvnias(s.min)}–${hryvnias(s.max)} ₴`
                : s.min != null
                  ? `Від ${hryvnias(s.min)} ₴`
                  : `До ${hryvnias(s.max!)} ₴`,
            next: { ...s, min: undefined, max: undefined },
          },
        ]
      : []),
    ...(s.inStock ? [{ key: 'stock', label: 'В наявності', next: { ...s, inStock: false } }] : []),
    ...(s.sale ? [{ key: 'sale', label: 'Зі знижкою', next: { ...s, sale: false } }] : []),
    ...(s.rating
      ? [{ key: 'rating', label: `Від ${s.rating}★`, next: { ...s, rating: undefined } }]
      : []),
    ...s.brand.map((v) => ({ key: `b-${v}`, label: name(data.brands, v), next: drop('brand', v) })),
    ...s.category.map((v) => ({
      key: `c-${v}`,
      label: name(data.categories, v),
      next: drop('category', v),
    })),
    ...s.form.map((v) => ({ key: `f-${v}`, label: name(FORM_OPTIONS, v), next: drop('form', v) })),
    ...s.purpose.map((v) => ({
      key: `p-${v}`,
      label: name(PURPOSE_OPTIONS, v),
      next: drop('purpose', v),
    })),
    ...s.features.map((v) => ({
      key: `x-${v}`,
      label: name(FEATURE_OPTIONS, v),
      next: drop('features', v),
    })),
    ...s.opt.map((v) => ({
      key: `o-${v}`,
      label:
        data.variantOptions?.find((o) => `${o.type}:${o.value}` === v)?.label ?? v.split(':')[1],
      next: { ...s, opt: s.opt.filter((x) => x !== v) },
    })),
  ]
}

export function ChipList({
  chips,
  onPick,
  onReset,
  className,
}: {
  chips: Chip[]
  onPick: (s: Sel) => void
  onReset: () => void
  className?: string
}) {
  return (
    <ul className={cn('flex flex-wrap items-center gap-1.5', className)}>
      {chips.map((c) => (
        <li className="shrink-0" key={c.key}>
          <button
            aria-label={`Прибрати фільтр «${c.label}»`}
            className="inline-flex h-10 items-center gap-1 rounded-full border bg-card pr-2.5 pl-3 text-[13px] lg:h-8 lg:pr-2 text-heading transition-colors hover:border-heading"
            onClick={() => onPick(c.next)}
            type="button"
          >
            {c.label}
            <X aria-hidden className="size-3.5 text-muted-foreground" />
          </button>
        </li>
      ))}
      <li className="shrink-0">
        <button
          className="h-10 px-1.5 text-[13px] font-medium text-primary lg:h-8 underline-offset-4 hover:underline"
          onClick={onReset}
          type="button"
        >
          Скинути все
        </button>
      </li>
    </ul>
  )
}

// ── The groups (shared by the sidebar and the sheet) ────────────────────────────────────────────────
export const OPTIONS: Record<ListGroup, (d: FiltersData) => Option[] | undefined> = {
  brand: (d) => (d.hideBrand ? undefined : d.brands),
  category: (d) => d.categories,
  form: () => FORM_OPTIONS,
  purpose: () => PURPOSE_OPTIONS,
  features: () => FEATURE_OPTIONS,
}
export const isList = (src: string): src is ListGroup => src in OPTIONS

/** One group as the bar and the column see it: a yes / no switch, or a group with a body. */
export type Entry =
  | {
      kind: 'switch'
      key: string
      label: string
      on: boolean
      count: number
      flip: () => void
      display: string
    }
  | {
      kind: 'group'
      key: string
      label: string
      chosen: number
      node: React.ReactNode
      display: string
    }

/** The groups to show under this selection, in the manager's order (nothing that would show empty). */
/** `keep` (the phone sheet): the choice when the sheet opened — groups and options shown then stay while it is open
 *  (counts follow the current choice), so a tap never removes what is above the finger and the list doesn't jump. */
export function useEntries(s: Sel, set: (s: Sel) => void, data: FiltersData, keep?: Sel): Entry[] {
  const c = useCounts(data, s)
  const k = useCounts(data, keep ?? s)
  // With `keep` (the sheet: its selection when opened; the desktop column: nothing chosen) the options are the ones
  // shown then, plus the chosen ones, with the current counts (0 = greyed): picking never inserts or drops a line
  // under the pointer — an option that appears only after a pick (it covers every product left) stays out
  const union = (now: Opt[], then: Opt[], options: { value: string }[]) => {
    if (!keep) return now
    const byNow = new Map(now.map((o) => [o.value, o]))
    const byThen = new Map(then.map((o) => [o.value, o]))
    return options
      .filter((o) => byThen.has(o.value) || byNow.get(o.value)?.chosen)
      .map((o) => byNow.get(o.value) ?? { ...byThen.get(o.value)!, count: 0, chosen: false })
  }
  const config = data.config ?? DEFAULT_FILTERS
  const toggle = (g: ListGroup, v: string) =>
    set({ ...s, [g]: s[g].includes(v) ? s[g].filter((x) => x !== v) : [...s[g], v] })
  // A yes / no filter is worth showing when chosen or when it narrows the list
  const useful = (count: number, chosen: boolean) => chosen || (count > 0 && count < c.total)
  const usefulThen = (count: number) => !!keep && count > 0 && count < k.total
  const out: Entry[] = []
  for (const g of config.groups) {
    if (g.source === 'stock' || g.source === 'sale') {
      const on = g.source === 'stock' ? s.inStock : s.sale
      const n = g.source === 'stock' ? c.stock : c.sale
      if (!useful(n, on) && !usefulThen(g.source === 'stock' ? k.stock : k.sale)) continue
      const flip = () =>
        set(g.source === 'stock' ? { ...s, inStock: !s.inStock } : { ...s, sale: !s.sale })
      out.push({
        kind: 'switch',
        key: g.source,
        label: g.label,
        on,
        count: n,
        flip,
        display: g.display,
      })
    } else if (g.source === 'price') {
      out.push({
        kind: 'group',
        key: 'price',
        label: g.label,
        chosen: s.min != null || s.max != null ? 1 : 0,
        node:
          keep && c.ceil <= c.floor ? (
            <PriceGroup cfg={g} ceil={k.ceil} floor={k.floor} prices={k.prices} s={s} set={set} />
          ) : (
            <PriceGroup cfg={g} ceil={c.ceil} floor={c.floor} prices={c.prices} s={s} set={set} />
          ),
        display: 'slider',
      })
    } else if (g.source === 'rating') {
      if (c.anyRated)
        out.push({
          kind: 'group',
          key: 'rating',
          label: g.label,
          chosen: s.rating ? 1 : 0,
          node: <StarsGroup cfg={g} counts={{ r4: c.rating4, r3: c.rating3 }} s={s} set={set} />,
          display: 'stars',
        })
    } else if (g.source === 'variant' && g.variantType) {
      const type = g.variantType
      const options = (data.variantOptions ?? [])
        .filter((o) => o.type === type)
        .map((o) => ({ value: o.value, label: o.label, swatch: o.swatch }))
      const chosen = s.opt.filter((o) => typeOf(o) === type).map((o) => o.slice(type.length + 1))
      const opts = union(
        shownOptions(options, c.variant(type), c.variantBase(type), chosen, c.total, config.zero),
        keep
          ? shownOptions(options, k.variant(type), k.variantBase(type), [], k.total, config.zero)
          : [],
        options,
      )
      if (!opts.length) continue
      const flip = (v: string) => {
        const key = `${type}:${v}`
        set({ ...s, opt: s.opt.includes(key) ? s.opt.filter((x) => x !== key) : [...s.opt, key] })
      }
      out.push({
        kind: 'group',
        key: `variant:${type}`,
        label: g.label,
        chosen: chosen.length,
        node: <ListGroupView cfg={g} chosenCount={chosen.length} onToggle={flip} opts={opts} />,
        display: g.display,
      })
    } else if (isList(g.source)) {
      const src = g.source
      const options = OPTIONS[src](data)
      if (!options) continue
      const opts = union(
        shownOptions(options, c[src], c.base[src], s[src], c.total, config.zero),
        keep ? shownOptions(options, k[src], k.base[src], keep[src], k.total, config.zero) : [],
        options,
      )
      if (!opts.length) continue
      out.push({
        kind: 'group',
        key: src,
        label: g.label,
        chosen: s[src].length,
        node: (
          <ListGroupView
            cfg={g}
            chosenCount={s[src].length}
            onToggle={(v) => toggle(src, v)}
            opts={opts}
          />
        ),
        display: g.display,
      })
    }
  }
  return out
}

/** The groups one under another (the desktop column and the phone sheet); neighbouring switches share a block. */
export function Panel({
  s,
  set,
  data,
  keep,
}: {
  s: Sel
  set: (s: Sel) => void
  data: FiltersData
  keep?: Sel
}) {
  const entries = useEntries(s, set, data, keep)
  const out: React.ReactNode[] = []
  let switches: React.ReactNode[] = []
  const flush = () => {
    if (switches.length) {
      out.push(
        <div className="border-b py-2 last:border-b-0" key={'sw-' + out.length}>
          {switches}
        </div>,
      )
    }
    switches = []
  }
  for (const e of entries) {
    if (e.kind === 'switch' && e.display === 'toggle') {
      switches.push(
        <SwitchRow checked={e.on} count={e.count} key={e.key} label={e.label} onChange={e.flip} />,
      )
      continue
    }
    flush()
    out.push(
      e.kind === 'switch' ? (
        <Group count={e.on ? 1 : 0} key={e.key} title={e.label}>
          <CheckRow checked={e.on} count={e.count} label={e.label} onChange={e.flip} />
        </Group>
      ) : (
        <React.Fragment key={e.key}>{e.node}</React.Fragment>
      ),
    )
  }
  flush()
  return <>{out}</>
}
