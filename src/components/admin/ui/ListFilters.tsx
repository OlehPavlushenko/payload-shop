'use client'
// A list's filters row (client component), shared by the products list («Бренд», «Категорія», «Порядок») and the
// orders list («Доставка», «Оплата», «Звідки», «Період»): one select per filter (a chosen one outlined in the
// accent), «Скинути фільтри» (its place kept while hidden; on a phone a «×» square beside the last filter) and an
// optional order select at the row's end (never outlined: an order is not a filter). A choice opens the list with
// ?key=value — the tab, search and other filters kept, back to page 1. Styles: ./listFilters.scss.
import { useRouter } from 'next/navigation'
import React, { useTransition } from 'react'

import './listFilters.scss'

export type ListChoice = { value: string; label: string; group?: string }
export type ListFilter = {
  /** The address key (?brand=, ?carrier=…) */
  key: string
  label: string
  /** The «any» option («Усі бренди», «Будь-яка») */
  all: string
  /** '' = none chosen */
  value: string
  choices: ListChoice[]
}
export type ListOrder = { key: string; label: string; value: string; choices: ListChoice[] }

/** Choices in their optgroups, in the given order (no group = plain options). */
const groups = (choices: ListChoice[]) => {
  const out: [string, ListChoice[]][] = []
  for (const c of choices) {
    const g = c.group ?? ''
    const last = out[out.length - 1]
    if (last && last[0] === g) last[1].push(c)
    else out.push([g, [c]])
  }
  return out
}

const options = (choices: ListChoice[]) =>
  groups(choices).map(([group, list]) => {
    const items = list.map((c) => (
      <option key={c.value} value={c.value}>
        {c.label}
      </option>
    ))
    return group ? (
      <optgroup key={group} label={group}>
        {items}
      </optgroup>
    ) : (
      items
    )
  })

export function ListFilters({ filters, order }: { filters: ListFilter[]; order?: ListOrder }) {
  const router = useRouter()
  const [pending, start] = useTransition()

  const go = (changes: Record<string, string | null>) => {
    const p = new URLSearchParams(window.location.search)
    p.delete('page')
    for (const [k, v] of Object.entries(changes)) {
      if (v) p.set(k, v)
      else p.delete(k)
    }
    const s = p.toString()
    start(() => router.push(`${window.location.pathname}${s ? `?${s}` : ''}`))
  }
  const anyOn = filters.some((f) => f.value)

  return (
    <div aria-busy={pending} className="list-filters">
      {filters.map((f) => (
        <label className={`list-filter${f.value ? ' is-on' : ''}`} key={f.key}>
          <span>{f.label}</span>
          <select
            // Uncontrolled: the choice stays shown while the list loads; a new value from the server remounts it
            defaultValue={f.value}
            key={f.value}
            onChange={(e) => go({ [f.key]: e.target.value || null })}
          >
            <option value="">{f.all}</option>
            {options(f.choices)}
          </select>
        </label>
      ))}
      {/* Reserved space: the button only fades in, the row never shifts */}
      <button
        aria-label="Скинути фільтри"
        className="op-btn op-btn--ghost list-filters__reset"
        disabled={!anyOn}
        onClick={() => go(Object.fromEntries(filters.map((f) => [f.key, null])))}
        type="button"
      >
        <span className="list-filters__reset-text">Скинути фільтри</span>
        <span aria-hidden className="list-filters__reset-x">
          ×
        </span>
      </button>
      {order && (
        <label className="list-filter list-filter--end">
          <span>{order.label}</span>
          <select
            defaultValue={order.value}
            key={order.value}
            onChange={(e) => go({ [order.key]: e.target.value || null })}
          >
            {options(order.choices)}
          </select>
        </label>
      )}
    </div>
  )
}
