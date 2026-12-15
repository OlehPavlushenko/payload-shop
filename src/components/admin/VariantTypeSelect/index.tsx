// «Тип варіанта» in «Фільтри каталогу» (a group with the «Варіант товару» parameter): a select of the shop's
// variant types (Колір, Розмір, Обʼєм…) loaded from /api/variantTypes, storing the type's name. Client field on
// Payload's useField and FieldLabel.
'use client'

import { FieldLabel, useField } from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'
import React, { useEffect, useState } from 'react'

export const VariantTypeSelect: TextFieldClientComponent = ({ field, path }) => {
  const { value, setValue } = useField<string>({ path })
  const [types, setTypes] = useState<{ name: string; label: string }[] | null>(null)

  useEffect(() => {
    fetch('/api/variantTypes?limit=100&depth=0', { credentials: 'include' })
      .then((r) => r.json())
      .then((d) =>
        setTypes(
          (d.docs ?? []).map((t: { name: string; label: string }) => ({
            name: t.name,
            label: t.label,
          })),
        ),
      )
      .catch(() => setTypes([]))
  }, [])

  return (
    <div className="field-type text" style={{ marginBottom: 'var(--base)' }}>
      <FieldLabel label={field.label} path={path} />
      <select
        className="variant-type-select"
        disabled={!types}
        onChange={(e) => setValue(e.target.value)}
        style={{
          width: '100%',
          height: 40,
          borderRadius: 'var(--style-radius-s, 6px)',
          border: '1px solid var(--theme-elevation-150)',
          background: 'var(--theme-input-bg)',
          color: 'var(--theme-text)',
          padding: '0 10px',
        }}
        value={value ?? ''}
      >
        <option value="">{types ? 'Оберіть тип…' : 'Завантаження…'}</option>
        {(types ?? []).map((t) => (
          <option key={t.name} value={t.name}>
            {t.label}
          </option>
        ))}
      </select>
      {typeof field.admin?.description === 'string' && (
        <p className="field-description" style={{ marginTop: 6 }}>
          {field.admin.description}
        </p>
      )}
    </div>
  )
}
