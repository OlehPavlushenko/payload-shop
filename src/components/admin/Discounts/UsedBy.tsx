// «Де використовується» for discounts (admin pass 2026-12-14): codes that shop features hand out — the wheel, the
// popup, the quiz, «Курс закінчується», the photo-review reward — say so in the list (UsedByCell, a muted line) and on
// the discount's page (UsedByNote in the sidebar: what it is for and why to keep a template off). ListTabs above the
// table: «Мої знижки» | «Персональні коди з колеса» (one-off copies made per spin, hidden from the main list by the
// collection's baseFilter). One shared fetch of GET /api/discounts/used-by (lib/discounts/usedBy.server).
'use client'

import { useDocumentInfo, useFormFields } from '@payloadcms/ui'
import { useSearchParams } from 'next/navigation'
import React, { useEffect, useState } from 'react'

let shared: Promise<Record<string, string[]>> | null = null
function useUsers() {
  const [map, setMap] = useState<Record<string, string[]> | null>(null)
  useEffect(() => {
    shared ??= fetch('/api/discounts/used-by', { credentials: 'include' })
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}))
    let live = true
    void shared.then((m) => live && setMap(m))
    return () => {
      live = false
    }
  }, [])
  return map
}

export function UsedByCell({
  rowData,
}: {
  rowData?: { code?: string; onlyEmail?: string | null }
}) {
  const map = useUsers()
  if (rowData?.onlyEmail)
    return <span style={{ opacity: 0.6 }}>Персональний код: {rowData.onlyEmail}</span>
  const who = map?.[String(rowData?.code ?? '').toUpperCase()]
  if (!who?.length) return <span style={{ opacity: 0.4 }}>—</span>
  return <span style={{ opacity: 0.75 }}>{who.map((w) => w.split(' — ')[0]).join(', ')}</span>
}

export function UsedByNote() {
  const map = useUsers()
  const code = useFormFields(([fields]) => fields.code?.value)
  const onlyEmail = useFormFields(([fields]) => fields.onlyEmail?.value)
  const { id } = useDocumentInfo()
  if (!id) return null
  if (onlyEmail)
    return (
      <p className="op-note" style={{ marginBottom: 16 }}>
        Персональний одноразовий код для {String(onlyEmail)} — створений автоматично (виграш на
        колесі). Зазвичай його не змінюють.
      </p>
    )
  const who = map?.[String(code ?? '').toUpperCase()]
  if (!who?.length) return null
  return (
    <div className="op-note" style={{ marginBottom: 16 }}>
      <b>Цю знижку використовує:</b>
      <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
        {who.map((w) => (
          <li key={w}>{w}</li>
        ))}
      </ul>
    </div>
  )
}

export function ListTabs() {
  const params = useSearchParams()
  const personal = (params?.toString() ?? '').includes('onlyEmail')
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
    <nav aria-label="Які знижки показати" style={{ display: 'flex', gap: 6, margin: '0 0 12px' }}>
      {/* Plain links on purpose: a full load makes Payload's list read the new filter from the address */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/admin/collections/discounts" style={tab(!personal)}>
        Мої знижки
      </a>
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/admin/collections/discounts?where[onlyEmail][exists]=true" style={tab(personal)}>
        Персональні коди з колеса
      </a>
    </nav>
  )
}
