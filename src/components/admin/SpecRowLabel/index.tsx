// Row title for «Характеристики» (products) and «Типові характеристики» (categories): «Обʼєм: 30 мл · Загальне»
// instead of «Характеристику 01». Client component on Payload's useRowLabel.
'use client'

import { useRowLabel } from '@payloadcms/ui'
import React from 'react'

type Row = { name?: string; value?: string; unit?: string; group?: string }

export function SpecRowLabel() {
  const { data, rowNumber } = useRowLabel<Row>()
  const name = data?.name?.trim() || `Характеристика ${(rowNumber ?? 0) + 1}`
  const value = [data?.value, data?.unit].filter(Boolean).join(' ')
  return (
    <span>
      {name}
      {value ? `: ${value}` : ''}
      {data?.group ? <span style={{ opacity: 0.55 }}>{` · ${data.group}`}</span> : null}
    </span>
  )
}
