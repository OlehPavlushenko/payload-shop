// The reviews list made readable (admin pass 5): tabs above the table «На перевірці (N) · Опубліковані · Відхилені ·
// Усі» (links with Payload's ?where filter; the pending count from REST /api/reviews limit 0); opened from a product's
// rating (?where[product][equals]=id) a chip «Товар: <name> ×» says the list is one product's (× shows all; the tabs
// keep the product), and cells: the rating as
// stars (the yes / no column is BoolCell from plugins/tidyColumns), the review's text cut to one line. Client components for Payload's
// beforeListTable and list Cell (src/collections/Reviews.ts).
'use client'

import type { DefaultCellComponentProps } from 'payload'
import { useSearchParams } from 'next/navigation'
import React, { useEffect, useState } from 'react'

import '../ui/controls.scss'

const BASE = '/admin/collections/reviews'
const TABS = [
  { key: 'pending', label: 'На перевірці' },
  { key: 'approved', label: 'Опубліковані' },
  { key: 'rejected', label: 'Відхилені' },
] as const

export function ReviewTabs() {
  const params = useSearchParams()
  const current = params?.get('where[status][equals]') ?? ''
  const product = params?.get('where[product][equals]') ?? ''
  const [pending, setPending] = useState<number | null>(null)
  const [productName, setProductName] = useState<string | null>(null)

  useEffect(() => {
    if (!product) return
    let live = true
    fetch(`/api/products/${encodeURIComponent(product)}?depth=0&select[title]=true`, {
      credentials: 'include',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { title?: string } | null) => live && setProductName(d?.title ?? null))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [product])
  const forProduct = product ? `where[product][equals]=${encodeURIComponent(product)}` : ''
  const href = (status: string) => {
    const q = [status && `where[status][equals]=${status}`, forProduct].filter(Boolean).join('&')
    return q ? `${BASE}?${q}` : BASE
  }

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
    <nav
      aria-label="Які відгуки показати"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 6,
        margin: '0 0 12px',
      }}
    >
      {TABS.map((t) => (
        <a key={t.key} href={href(t.key)} style={tab(current === t.key)}>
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
      <a href={href('')} style={tab(!current)}>
        Усі
      </a>
      {product && (
        <a
          aria-label="Прибрати фільтр за товаром — показати відгуки на всі товари"
          className="op-chip is-on"
          href={current ? `${BASE}?where[status][equals]=${current}` : BASE}
          style={{ gap: 6, maxWidth: '100%' }}
        >
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            Товар: {productName ?? `№${product}`}
          </span>
          <span aria-hidden>×</span>
        </a>
      )}
    </nav>
  )
}

export function StarsCell({ cellData }: DefaultCellComponentProps) {
  const n = Math.max(0, Math.min(5, Math.round(Number(cellData) || 0)))
  if (!n) return <span style={{ opacity: 0.4 }}>—</span>
  return (
    <span
      aria-label={`${n} з 5`}
      style={{ color: '#d4a017', letterSpacing: 1, whiteSpace: 'nowrap' }}
    >
      {'★'.repeat(n)}
      <span style={{ opacity: 0.25 }}>{'★'.repeat(5 - n)}</span>
    </span>
  )
}

export function ShortTextCell({ cellData }: DefaultCellComponentProps) {
  const t = String(cellData ?? '')
    .replace(/\s+/g, ' ')
    .trim()
  if (!t) return <span style={{ opacity: 0.4 }}>—</span>
  return (
    <span
      title={t}
      style={{
        display: 'inline-block',
        maxWidth: 360,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        verticalAlign: 'bottom',
      }}
    >
      {t}
    </span>
  )
}
