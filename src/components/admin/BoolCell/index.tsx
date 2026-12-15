// A yes / no column in admin lists: «✓ так» in green or a muted «—», instead of Payload's monospace «так» / «ні» pill.
// Set on every checkbox field without its own Cell by plugins/tidyColumns. Client component for Payload's list Cell.
'use client'

import type { DefaultCellComponentProps } from 'payload'
import React from 'react'

export function BoolCell({ cellData }: DefaultCellComponentProps) {
  return cellData ? (
    <span
      style={{ color: 'var(--theme-success-500, #2f6a2a)', fontWeight: 600, whiteSpace: 'nowrap' }}
    >
      ✓ так
    </span>
  ) : (
    <span style={{ opacity: 0.4 }}>—</span>
  )
}
