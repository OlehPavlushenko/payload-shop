// Category field «Google (google_product_category)» (Categories → «Категорії маркетплейсів»): shows the chosen Google
// category as its path, «Обрати» opens a search over Google's taxonomy (GET /api/categories/google-taxonomy, English
// words or the number) in a panel below the field (nothing under it moves while it fills). Empty → says which
// parent's category the feeds take instead. Client component; @payloadcms/ui useField and FieldLabel, the REST API.
'use client'

import { FieldLabel, useField } from '@payloadcms/ui'
import type { NumberFieldClientComponent } from 'payload'
import React, { useEffect, useState } from 'react'
import { api, useJson } from '@/utilities/api'
import { useDebounced } from '@/utilities/useDebounced'

type Hit = { id: number; path: string }
type Cat = {
  id: number
  title: string
  parent?: number | null
  marketplaces?: { google?: number | null } | null
}

const muted: React.CSSProperties = { color: 'var(--theme-elevation-500)', fontSize: 13 }
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- taxonomy / category answers of different shapes
const getJson = (url: string) => api<any>(url).catch(() => null)
const pathOf = async (id: number): Promise<string | null> =>
  (await getJson(`/api/categories/google-taxonomy?id=${id}`))?.path ?? null

/** The nearest parent with a Google category: «Здоров’я» + its path. */
async function inherited(parent: number): Promise<{ from: string; path: string } | null> {
  for (let id: number | null | undefined = parent, guard = 0; id && guard < 6; guard++) {
    const c = (await getJson(
      `/api/categories/${id}?depth=0&select[title]=true&select[parent]=true&select[marketplaces]=true`,
    )) as Cat | null
    if (!c) return null
    const g = c.marketplaces?.google
    if (g) return { from: c.title, path: (await pathOf(g)) ?? `№ ${g}` }
    id = c.parent
  }
  return null
}

const GoogleCategoryField: NumberFieldClientComponent = ({ field, path, readOnly }) => {
  const fieldPath = path ?? field.name
  const { value, setValue } = useField<number | null>({ path: fieldPath })
  const parent = useField<number | { id: number } | null>({ path: 'parent' }).value
  const parentId = parent && typeof parent === 'object' ? parent.id : parent
  // Fetched answers remember what they were for, so a changed value shows nothing stale (no setState in effects)
  const [known, setKnown] = useState<{ id: number; path: string } | null>(null)
  const [parentInfo, setParentInfo] = useState<{
    parent: number
    found: { from: string; path: string } | null
  } | null>(null)
  const label = value && known?.id === value ? known.path : null
  const fromParent = !value && parentId && parentInfo?.parent === parentId ? parentInfo.found : null
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')

  useEffect(() => {
    if (!value || known?.id === value) return
    let live = true
    void pathOf(value).then(
      (p) => live && setKnown({ id: value, path: p ?? `Невідомий номер ${value}` }),
    )
    return () => {
      live = false
    }
  }, [value, known])

  useEffect(() => {
    if (value || !parentId || parentInfo?.parent === parentId) return
    let live = true
    void inherited(parentId).then((found) => live && setParentInfo({ parent: parentId, found }))
    return () => {
      live = false
    }
  }, [value, parentId, parentInfo])

  // Search once the typing pauses; «Шукаємо…» until the answer is for what is typed now
  const term = q.trim()
  const url =
    open && term.length >= 2
      ? `/api/categories/google-taxonomy?q=${encodeURIComponent(term)}`
      : null
  const settled = useDebounced(url, 250)
  const search = useJson<{ results?: Hit[] }>(settled)
  const hits =
    settled !== url ? null : search.data ? (search.data.results ?? []) : search.error ? [] : null

  const pick = (h: Hit) => {
    setValue(h.id)
    setKnown(h)
    setOpen(false)
    setQ('')
  }

  return (
    <div className="field-type" style={{ marginBottom: 'var(--spacing-field, 24px)' }}>
      <FieldLabel label={typeof field.label === 'string' ? field.label : 'Google'} />
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <div
          style={{
            flex: '1 1 260px',
            minHeight: 40,
            padding: '8px 12px',
            border: '1px solid var(--theme-elevation-150)',
            borderRadius: 'var(--style-radius-s, 4px)',
            background: 'var(--theme-input-bg)',
          }}
        >
          {value ? (
            <span>
              <b>{value}</b> · {label ?? '…'}
            </span>
          ) : fromParent ? (
            <span style={muted}>
              Не задано — фід бере з «{fromParent.from}»: {fromParent.path}
            </span>
          ) : (
            <span style={muted}>Не задано</span>
          )}
        </div>
        <button
          className="btn btn--style-secondary btn--size-small"
          disabled={readOnly}
          onClick={() => setOpen((o) => !o)}
          style={{ margin: 0 }}
          type="button"
        >
          {open ? 'Закрити' : 'Обрати'}
        </button>
        {value ? (
          <button
            className="btn btn--style-secondary btn--size-small"
            disabled={readOnly}
            onClick={() => setValue(null)}
            style={{ margin: 0 }}
            type="button"
          >
            Очистити
          </button>
        ) : null}
      </div>
      {open && (
        <div
          style={{
            marginTop: 8,
            padding: 10,
            border: '1px solid var(--theme-elevation-150)',
            borderRadius: 8,
            background: 'var(--theme-elevation-0)',
          }}
        >
          <input
            autoFocus
            onChange={(e) => setQ(e.target.value)}
            placeholder="Англійською: vitamins, skin care, laundry… або номер"
            style={{ width: '100%' }}
            type="search"
            value={q}
          />
          <ul
            style={{
              listStyle: 'none',
              margin: '8px 0 0',
              padding: 0,
              minHeight: 160,
              maxHeight: 280,
              overflowY: 'auto',
            }}
          >
            {q.trim().length < 2 ? (
              <li style={muted}>
                Список категорій Google лише англійською (номери однакові для всіх мов). Почніть
                вводити — щонайменше 2 літери.
              </li>
            ) : hits === null ? (
              <li style={muted}>Шукаємо…</li>
            ) : hits.length ? (
              hits.map((h) => (
                <li key={h.id}>
                  <button
                    onClick={() => pick(h)}
                    style={{
                      display: 'flex',
                      width: '100%',
                      gap: 12,
                      padding: '6px 8px',
                      border: 0,
                      borderRadius: 6,
                      background: 'none',
                      cursor: 'pointer',
                      textAlign: 'left',
                      color: 'var(--theme-text)',
                      font: 'inherit',
                    }}
                    type="button"
                  >
                    <small style={{ ...muted, minWidth: 52 }}>{h.id}</small>
                    <span>{h.path}</span>
                  </button>
                </li>
              ))
            ) : (
              <li style={muted}>Нічого не знайшли — спробуйте інше слово англійською</li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}

export default GoogleCategoryField
