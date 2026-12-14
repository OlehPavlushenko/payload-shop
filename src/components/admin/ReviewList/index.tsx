// The reviews list made readable (admin pass 5): tabs above the table «На перевірці (N) · Опубліковані · Відхилені ·
// Усі» (links with Payload's ?where filter; the pending count from REST /api/reviews limit 0), and cells: the rating as
// stars, «Підтверджена покупка» as ✓, the review's text cut to one line. Client components for Payload's
// beforeListTable and list Cell (src/collections/Reviews.ts).
'use client'

import type { DefaultCellComponentProps } from 'payload'
import { useSearchParams } from 'next/navigation'
import React, { useEffect, useState } from 'react'

const BASE = '/admin/collections/reviews'
const TABS = [
  { key: 'pending', label: 'На перевірці' },
  { key: 'approved', label: 'Опубліковані' },
  { key: 'rejected', label: 'Відхилені' },
] as const

export function ReviewTabs() {
  const params = useSearchParams()
  const current = params?.get('where[status][equals]') ?? ''
  const [pending, setPending] = useState<number | null>(null)

  useEffect(() => {
    let live = true
    fetch('/api/reviews?where[status][equals]=pending&limit=0&depth=0', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { totalDocs?: number } | null) => live && setPending(d?.totalDocs ?? null))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [])

  const tab = (active: boolean): React.CSSProperties => ({
    padding: '6px 14px',
    borderRadius: 999,
    fontSize: 14,
    textDecoration: 'none',
    color: 'var(--theme-text)',
    background: active ? 'var(--theme-elevation-100)' : 'transparent',
    fontWeight: active ? 600 : 400,
  })
  return (
    <nav aria-label="Які відгуки показати" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, margin: '0 0 12px' }}>
      {TABS.map((t) => (
        <a key={t.key} href={`${BASE}?where[status][equals]=${t.key}`} style={tab(current === t.key)}>
          {t.label}
          {t.key === 'pending' && pending ? (
            <span
              style={{
                marginLeft: 6,
                padding: '0 7px',
                borderRadius: 999,
                background: 'var(--theme-warning-500, #d97706)',
                color: '#fff',
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              {pending}
            </span>
          ) : null}
        </a>
      ))}
      <a href={BASE} style={tab(!current)}>
        Усі
      </a>
    </nav>
  )
}

export function StarsCell({ cellData }: DefaultCellComponentProps) {
  const n = Math.max(0, Math.min(5, Math.round(Number(cellData) || 0)))
  if (!n) return <span style={{ opacity: 0.4 }}>—</span>
  return (
    <span aria-label={`${n} з 5`} style={{ color: '#d4a017', letterSpacing: 1, whiteSpace: 'nowrap' }}>
      {'★'.repeat(n)}
      <span style={{ opacity: 0.25 }}>{'★'.repeat(5 - n)}</span>
    </span>
  )
}

export function VerifiedCell({ cellData }: DefaultCellComponentProps) {
  return cellData ? (
    <span style={{ color: 'var(--theme-success-500, #2f6a2a)', fontWeight: 600 }}>✓ так</span>
  ) : (
    <span style={{ opacity: 0.4 }}>—</span>
  )
}

export function ShortTextCell({ cellData }: DefaultCellComponentProps) {
  const t = String(cellData ?? '').replace(/\s+/g, ' ').trim()
  if (!t) return <span style={{ opacity: 0.4 }}>—</span>
  return (
    <span title={t} style={{ display: 'inline-block', maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', verticalAlign: 'bottom' }}>
      {t}
    </span>
  )
}
