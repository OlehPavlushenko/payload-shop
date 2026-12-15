// The link field's «Адреса» (fields/link: menus, footer, buttons): the address as text, plus «Обрати з каталогу» —
// a search over categories, brands and products; a pick fills «/catalog/<slug>», «/brands/<slug>» or
// «/products/<slug>», and the link's text when it is still empty. The list opens below the field in reserved space
// (nothing under it moves). Client component; @payloadcms/ui useField and FieldLabel, the REST API (drafts aside),
// lib/categoryPath.
'use client'

import { FieldLabel, useField } from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'
import React, { useEffect, useState } from 'react'

import { categoryPath } from '@/lib/categoryPath'

type Hit = { kind: 'category' | 'brand' | 'product'; title: string; href: string }

const KIND: Record<Hit['kind'], string> = {
  category: 'Категорія',
  brand: 'Бренд',
  product: 'Товар',
}

async function search(q: string): Promise<Hit[]> {
  const like = encodeURIComponent(q)
  const [cats, products] = await Promise.all([
    fetch(
      `/api/categories?where[title][like]=${like}&limit=6&depth=0&select[title]=true&select[slug]=true&select[kind]=true`,
      { credentials: 'include' },
    ).then((r) => r.json()),
    fetch(
      `/api/products?where[title][like]=${like}&where[_status][equals]=published&limit=6&depth=0&select[title]=true&select[slug]=true`,
      { credentials: 'include' },
    ).then((r) => r.json()),
  ])
  return [
    ...((cats.docs ?? []) as { title: string; slug: string; kind?: string }[])
      .filter((c) => c.slug)
      .map((c) => ({
        kind: c.kind === 'brand' ? ('brand' as const) : ('category' as const),
        title: c.title,
        href: categoryPath(c.slug, c.kind),
      })),
    ...((products.docs ?? []) as { title: string; slug: string }[])
      .filter((p) => p.slug)
      .map((p) => ({ kind: 'product' as const, title: p.title, href: `/products/${p.slug}` })),
  ]
}

export const LinkUrlField: TextFieldClientComponent = ({ field, path, readOnly }) => {
  const fieldPath = path ?? field.name
  const { value, setValue, showError, errorMessage } = useField<string>({ path: fieldPath })
  const labelField = useField<string>({ path: fieldPath.replace(/url$/, 'label') })
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<Hit[] | null>(null)

  useEffect(() => {
    if (!open || q.trim().length < 2) return
    const t = setTimeout(() => {
      search(q.trim())
        .then(setHits)
        .catch(() => setHits([]))
    }, 250)
    return () => clearTimeout(t)
  }, [q, open])

  const pick = (h: Hit) => {
    setValue(h.href)
    if (!labelField.value) labelField.setValue(h.title)
    setOpen(false)
    setQ('')
    setHits(null)
  }

  const label = typeof field.label === 'string' ? field.label : 'Адреса'
  return (
    <div className={`field-type text${showError ? ' error' : ''}`} style={{ flex: '1 1 auto' }}>
      <FieldLabel htmlFor={`field-${fieldPath}`} label={label} required={field.required} />
      <div style={{ display: 'flex', gap: 8 }}>
        <input
          disabled={readOnly}
          id={`field-${fieldPath}`}
          onChange={(e) => setValue(e.target.value)}
          placeholder={
            typeof field.admin?.placeholder === 'string' ? field.admin.placeholder : undefined
          }
          style={{ flex: 1 }}
          type="text"
          value={value ?? ''}
        />
        <button
          className="btn btn--style-secondary btn--size-small"
          disabled={readOnly}
          onClick={() => setOpen((o) => !o)}
          style={{ margin: 0, whiteSpace: 'nowrap' }}
          type="button"
        >
          {open ? 'Закрити' : 'Обрати з каталогу'}
        </button>
      </div>
      {showError && <div className="field-error">{errorMessage}</div>}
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
            placeholder="Назва категорії, бренду чи товару"
            type="search"
            value={q}
          />
          <ul
            style={{
              listStyle: 'none',
              margin: '8px 0 0',
              padding: 0,
              minHeight: 120,
              maxHeight: 240,
              overflowY: 'auto',
            }}
          >
            {q.trim().length < 2 ? (
              <li style={{ color: 'var(--theme-elevation-500)', fontSize: 13 }}>
                Почніть вводити назву — щонайменше 2 літери
              </li>
            ) : hits === null ? (
              <li style={{ color: 'var(--theme-elevation-500)', fontSize: 13 }}>Шукаємо…</li>
            ) : hits.length ? (
              hits.map((h) => (
                <li key={h.href}>
                  <button
                    onClick={() => pick(h)}
                    style={{
                      display: 'flex',
                      width: '100%',
                      justifyContent: 'space-between',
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
                    <span>{h.title}</span>
                    <small style={{ color: 'var(--theme-elevation-500)' }}>
                      {KIND[h.kind]} · {h.href}
                    </small>
                  </button>
                </li>
              ))
            ) : (
              <li style={{ color: 'var(--theme-elevation-500)', fontSize: 13 }}>
                Нічого не знайшли
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
