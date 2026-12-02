// Row title in «Фільтри каталогу» → «Групи фільтрів»: «Ціна · Повзунок з гістограмою», greyed «(вимкнена)» when
// off, instead of «Група 01». Client component on Payload's useRowLabel; names from lib/filterConfig.
'use client'

import { useRowLabel } from '@payloadcms/ui'
import React from 'react'

import { DISPLAYS, SOURCES } from '@/lib/filterConfig'

type Row = { source?: string; label?: string; display?: string; enabled?: boolean; quick?: boolean }

export function FilterGroupLabel() {
  const { data, rowNumber } = useRowLabel<Row>()
  const src = SOURCES.find((s) => s.value === data?.source)
  const name = data?.label || src?.label || `Група ${(rowNumber ?? 0) + 1}`
  const look = DISPLAYS.find((d) => d.value === data?.display)?.label
  return (
    <span style={{ opacity: data?.enabled === false ? 0.5 : 1 }}>
      {name}
      {look ? ` · ${look}` : ''}
      {data?.quick ? ' · у чіпах' : ''}
      {data?.enabled === false ? ' (вимкнена)' : ''}
    </span>
  )
}
