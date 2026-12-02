// A price column in admin lists (products, variants): kopecks shown as «209 ₴» with lib/currency formatUAH, the
// same on the server and in the browser (the plugin's own cell used Intl, which writes «грн» in Node and «₴» in
// Chrome — a hydration error). Client component for Payload's list Cell.
'use client'

import type { DefaultCellComponentProps } from 'payload'
import React from 'react'

import { formatUAH } from '@/lib/currency'

export function PriceCell({ cellData }: DefaultCellComponentProps) {
  return <span>{typeof cellData === 'number' ? formatUAH(cellData) : '—'}</span>
}
