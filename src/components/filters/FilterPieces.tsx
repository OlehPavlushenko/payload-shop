// The pieces every filter group is built from: BareGroups (true inside a top-bar dropdown: body only), Group (a
// heading that folds), Fold («Показати ще»), CheckRow (a checkbox line with its count).
'use client'

import { ChevronDown } from 'lucide-react'
import React, { createContext, useContext, useState } from 'react'

import { cn } from '@/utilities/cn'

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
