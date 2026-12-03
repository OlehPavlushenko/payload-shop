// «Результати» column in the discounts list: «12 замовл. · 18 400 ₴» for the last 90 days (orders with the discount
// and their revenue), «—» when none. One request for the whole list (./useStats). Client component for Payload's list Cell.
'use client'

import type { DefaultCellComponentProps } from 'payload'
import React from 'react'

import { formatUAH } from '@/lib/currency'

import { useStats } from './useStats'

export function StatsCell({ rowData }: DefaultCellComponentProps) {
  const data = useStats(90)
  const s = data?.stats[Number((rowData as { id?: number }).id)]
  if (!data) return <span style={{ opacity: 0.5 }}>…</span>
  if (!s?.uses) return <span style={{ opacity: 0.5 }}>—</span>
  return (
    <span style={{ whiteSpace: 'nowrap' }}>
      {s.uses} замовл. · {formatUAH(s.revenue)}
    </span>
  )
}
