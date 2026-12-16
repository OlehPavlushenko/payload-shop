// The quick search's logic (./Palette draws it): the places and actions this role may open, loaded once per opening
// from GET /next/admin-search and filtered in the browser as you type (lib/admin/search matchLinks), and the records —
// orders, products, buyers — asked from the server 200 ms after the typing pauses (utilities/useDebounced; useJson
// drops a stale answer). One flat list of rows in groups for ↑ / ↓ / Enter; the state the list area shows
// (hint / loading / empty / rows). A buyer's sum is what all their orders came to («замовлень на 35 ₴»). Uses React, utilities/api, lib/admin/search.
'use client'

import { useState } from 'react'

import { matchLinks, parseQuery, type SearchLink } from '@/lib/admin/search'
import type { SearchHit, SearchResult } from '@/lib/admin/search.server'
import { useJson } from '@/utilities/api'
import { useDebounced } from '@/utilities/useDebounced'

export type Row = SearchHit & { key: string; i: number; sideNote?: string }
export type Group = { key: string; title: string; rows: Row[] }
export type PaletteState = 'rows' | 'loading' | 'empty' | 'error'

const URL_BASE = '/next/admin-search'

/** Whether the query is worth asking the server: two letters, or any digit (an order number). */
const askable = (q: string) => q.length >= 2 || /\d/.test(q)

const linkRows = (list: SearchLink[], prefix: string): Omit<Row, 'i'>[] =>
  list.map((l) => ({
    key: `${prefix}:${l.href}:${l.label}`,
    href: l.href,
    title: l.label,
    meta: l.hint ?? '',
  }))

const hitRows = (
  list: SearchHit[] | undefined,
  prefix: string,
  sideNote?: string,
): Omit<Row, 'i'>[] =>
  (list ?? []).map((h, j) => ({ ...h, key: `${prefix}:${j}:${h.href}`, sideNote }))

export function usePalette() {
  const [query, setQuery] = useState('')
  const [pick, setPick] = useState({ q: '', i: 0 })
  const text = parseQuery(query).text
  const settled = useDebounced(text, 200)

  const links = useJson<{ links: { sections: SearchLink[]; actions: SearchLink[] } }>(URL_BASE)
  const recordsUrl =
    settled && askable(settled) ? `${URL_BASE}?q=${encodeURIComponent(settled)}` : null
  const records = useJson<SearchResult>(recordsUrl)
  const found = records.data

  const sections = {
    key: 'sections',
    title: 'Розділи',
    rows: linkRows(matchLinks(links.data?.links.sections ?? [], text), 's'),
  }
  const actions = {
    key: 'actions',
    title: 'Дії',
    rows: linkRows(matchLinks(links.data?.links.actions ?? [], text), 'a').map((r) => ({
      ...r,
      title: `+ ${r.title}`,
    })),
  }
  // Before anything is typed: what to do, then where to go; then the records first
  const shown = (
    text
      ? [
          { key: 'orders', title: 'Замовлення', rows: hitRows(found?.orders, 'o') },
          { key: 'products', title: 'Товари', rows: hitRows(found?.products, 'p') },
          {
            key: 'customers',
            title: 'Покупці',
            rows: hitRows(found?.customers, 'c', 'замовлень на'),
          },
          sections,
          actions,
        ]
      : [actions, sections]
  ).filter((g) => g.rows.length)
  // Each row with its place in the whole list (↑ / ↓ and aria-activedescendant count across the groups)
  let n = 0
  const groups: Group[] = shown.map((g) => ({ ...g, rows: g.rows.map((r) => ({ ...r, i: n++ })) }))
  const rows = groups.flatMap((g) => g.rows)

  const waiting =
    (!!text && askable(text) && (text !== settled || records.loading)) || links.loading
  const state: PaletteState = rows.length
    ? 'rows'
    : waiting
      ? 'loading'
      : records.error || links.error
        ? 'error'
        : 'empty'

  // The highlighted row: back to the first one whenever the query changes
  const active = rows.length ? Math.min(pick.q === query ? pick.i : 0, rows.length - 1) : -1
  const move = (by: number) => {
    if (!rows.length) return
    setPick({ q: query, i: (active + by + rows.length) % rows.length })
  }
  const choose = (i: number) => setPick({ q: query, i })
  // Enter on the first row only once the records are in: they come first and would push it down a moment later
  const enterable = active >= 0 && (!waiting || pick.q === query)

  return {
    query,
    setQuery,
    groups,
    rows,
    active,
    move,
    choose,
    state,
    waiting,
    enterable,
    error: records.error || links.error,
  }
}
