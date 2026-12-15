// Row titles for arrays inside page blocks and shared content («Показник 01», «Питання 01» told nothing): the row's
// own text — «12 000 · клієнтів» (value + label), «2019 · Перший завод» (year + title), else its heading / title /
// name / question / label / text, or a link's label; cut to one line. Empty row → «<singular> N». Set by
// lib/admin/blockTitles on every array without its own RowLabel. Client component on Payload's useRowLabel.
'use client'

import { useRowLabel } from '@payloadcms/ui'
import React from 'react'

type Data = Record<string, unknown> & { link?: { label?: string | null } | null }

const str = (v: unknown) =>
  typeof v === 'string' ? v.replace(/\*/g, '').replace(/\s+/g, ' ').trim() : ''
const PAIRS: [string, string][] = [
  ['value', 'label'],
  ['year', 'title'],
]
const SINGLE = ['heading', 'title', 'name', 'question', 'label', 'text', 'eyebrow', 'value']

export function titleOfRow(d: Data | undefined): string {
  if (!d) return ''
  for (const [a, b] of PAIRS) if (str(d[a]) && str(d[b])) return `${str(d[a])} · ${str(d[b])}`
  for (const k of SINGLE) if (str(d[k])) return str(d[k])
  return str(d.link?.label)
}

export function ItemTitle({ singular }: { singular?: string }) {
  const { data, rowNumber } = useRowLabel<Data>()
  const t = titleOfRow(data)
  const cut = t.length > 90 ? `${t.slice(0, 88).trimEnd()}…` : t
  return <span>{cut || `${singular ?? 'Рядок'} ${(rowNumber ?? 0) + 1}`}</span>
}
