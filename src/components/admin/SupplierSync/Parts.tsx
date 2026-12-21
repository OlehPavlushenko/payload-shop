// Pieces of the supplier's panel (./index): the price-list plan and last-run shapes (from POST
// /api/suppliers/:id/preview and the record's lastRun), file format names, and a price / stock «old → new» cell.
import React from 'react'

import { formatUAH } from '@/lib/currency'

export type Change = {
  key: string
  kind: 'product' | 'variant'
  productId: number
  title: string
  sku: string | null
  oldPrice: number | null
  newPrice: number | null
  oldStock: number | null
  newStock: number | null
  suspicious: boolean
  missing: boolean
}
export type Plan = {
  format: string
  rows: number
  matched: number
  unchanged: number
  changes: Change[]
  total: number
  notFound: { sku: string | null; name: string | null; price: number | null }[]
  notFoundTotal: number
  noPrice: number
  newProducts: {
    sku: string | null
    name: string
    price: number
    stock: number
    photos: number
    categories: string[]
  }[]
  newMore: number
}
export type Run = {
  at: string
  mode: string
  source: string
  rows: number
  matched: number
  changed: number
  applied: number
  held: number
  notFound: number
  created?: number
  error?: string
}

export const FORMAT: Record<string, string> = { yml: 'YML', csv: 'CSV', xlsx: 'Excel' }

export function Price({ c }: { c: Change }) {
  if (c.newPrice == null)
    return <span className="op-muted">{c.oldPrice != null ? formatUAH(c.oldPrice) : '—'}</span>
  const pct = c.oldPrice ? Math.round(((c.newPrice - c.oldPrice) / c.oldPrice) * 100) : null
  return (
    <span className="sup-move">
      <s>{c.oldPrice != null ? formatUAH(c.oldPrice) : '—'}</s> → <b>{formatUAH(c.newPrice)}</b>
      {pct != null && pct !== 0 && (
        <em className={pct > 0 ? 'is-up' : 'is-down'}>{pct > 0 ? `+${pct}` : pct}%</em>
      )}
    </span>
  )
}

export function Stock({ c }: { c: Change }) {
  if (c.newStock == null) return <span className="op-muted">{c.oldStock ?? '—'}</span>
  return (
    <span className="sup-move">
      <s>{c.oldStock ?? '—'}</s> →{' '}
      <b className={c.newStock === 0 ? 'is-zero' : ''}>
        {c.newStock === 0 ? '0 (немає)' : c.newStock}
      </b>
    </span>
  )
}
