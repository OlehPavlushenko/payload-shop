// Product filters, desktop layout «рядок зверху»: a button per group opening a dropdown, switches as pills; every
// change applies at once. Uses ./filtersState, ./filterEntries.
'use client'

import { ChevronDown, X } from 'lucide-react'
import React, { useEffect, useRef, useState } from 'react'

import { EMPTY_SELECTION as EMPTY } from '@/lib/filters'
import { cn } from '@/utilities/cn'

import { BareGroups } from './FilterGroups'

import { useFilters } from './filtersState'
import { useEntries } from './filterEntries'

/** How the desktop shows the filters: the left column (default) or a bar of dropdowns above the grid. */
export const useFilterLayout = () => useFilters()?.data.config?.layout ?? 'sidebar'

/** Desktop, layout «рядок зверху»: one button per group opening its body in a dropdown, then the switches as pills
 * that flip at once; every change applies at once (like the column), the chosen count on each button. The pills
 * are the groups the page offers with nothing chosen, so they never come and go while filtering (a group that
 * has nothing left under the current choice stays, greyed); a dropdown closes on a click outside, Esc or a scroll. */
export function FilterBar() {
  const ctx = useFilters()
  const [open, setOpen] = useState<{ key: string; right: boolean } | null>(null)
  const bar = useRef<HTMLDivElement>(null)
  const data = ctx?.data ?? { products: [], brands: [] }
  const go = ctx?.go ?? (() => {})
  const live = useEntries(ctx?.live ?? EMPTY, go, data)
  const base = useEntries(EMPTY, go, data)
  // Closes on a click outside the bar, Esc (focus back on the button) or once the page scrolls (it would ride over
  // the sticky header)
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => {
      if (!bar.current?.contains(e.target as Node)) setOpen(null)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      bar.current?.querySelector<HTMLButtonElement>(`[data-key="${open.key}"]`)?.focus()
      setOpen(null)
    }
    const y = window.scrollY
    const scroll = () => {
      if (Math.abs(window.scrollY - y) > 40) setOpen(null)
    }
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', esc)
    window.addEventListener('scroll', scroll, { passive: true })
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', esc)
      window.removeEventListener('scroll', scroll)
    }
  }, [open])
  if (!ctx) return null
  // The stable list (with nothing chosen) plus anything chosen that it lacks; groups first, switches last
  const keys = [
    ...base.map((e) => e.key),
    ...live.filter((e) => !base.some((b) => b.key === e.key)).map((e) => e.key),
  ]
  const items = keys
    .map((key) => ({
      key,
      now: live.find((e) => e.key === key),
      was: base.find((e) => e.key === key)!,
    }))
    .map((x) => ({ ...x, e: x.now ?? x.was }))
    .sort((a, b) => Number(a.e.kind === 'switch') - Number(b.e.kind === 'switch'))
  if (!items.length) return null
  const pill = (on: boolean) =>
    cn(
      'inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm whitespace-nowrap transition-colors disabled:cursor-default disabled:opacity-45',
      on
        ? 'border-heading bg-heading text-background'
        : 'bg-card text-heading enabled:hover:border-heading',
    )
  // Each look gets a panel that fits it: the price slider and tiles wider, short lists as wide as they need
  const width = (d: string) =>
    d === 'slider' ? 'w-85' : d === 'tiles' ? 'w-100' : 'w-max min-w-56 max-w-105'
  return (
    <div
      aria-label="Фільтри"
      className="hidden min-w-0 flex-wrap items-center gap-2 lg:flex"
      ref={bar}
      role="group"
    >
      {items.map(({ key, now, e }) =>
        e.kind === 'switch' ? (
          <button
            aria-pressed={!!now && now.kind === 'switch' && now.on}
            className={pill(!!now && now.kind === 'switch' && now.on)}
            disabled={!now}
            key={key}
            onClick={now?.kind === 'switch' ? now.flip : undefined}
            type="button"
          >
            {e.label}
            {now?.kind === 'switch' && now.on && <X aria-hidden className="size-3.5" />}
          </button>
        ) : (
          <div className="relative" key={key}>
            <button
              aria-expanded={open?.key === key}
              className={cn(
                pill(false),
                now?.kind === 'group' && (now.chosen > 0 || open?.key === key) && 'border-heading',
              )}
              data-key={key}
              disabled={!now}
              onClick={(ev) => {
                const box = ev.currentTarget.getBoundingClientRect()
                setOpen(
                  open?.key === key
                    ? null
                    : { key, right: box.left + 400 > window.innerWidth - 16 },
                )
              }}
              title={now ? undefined : 'Немає варіантів при поточному виборі'}
              type="button"
            >
              {e.label}
              {now?.kind === 'group' && now.chosen > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-heading px-1 text-[11px] font-semibold text-background">
                  {now.chosen}
                </span>
              )}
              <ChevronDown
                aria-hidden
                className={cn(
                  'size-4 text-muted-foreground transition-transform',
                  open?.key === key && 'rotate-180',
                )}
              />
            </button>
            {open?.key === key && now?.kind === 'group' && (
              <div
                aria-label={e.label}
                className={cn(
                  'absolute top-full z-30 mt-2 max-h-[min(70vh,520px)] overflow-y-auto overscroll-contain rounded-[calc(var(--radius)*1.4)] border bg-card p-4 shadow-[0_18px_40px_-20px_rgb(0_0_0/0.35)]',
                  width(now.display),
                  open.right ? 'right-0' : 'left-0',
                )}
                role="dialog"
              >
                <BareGroups.Provider value>{now.node}</BareGroups.Provider>
              </div>
            )}
          </div>
        ),
      )}
    </div>
  )
}
