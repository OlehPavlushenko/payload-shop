// «Тип варіанта» in «Фільтри каталогу» (a group with the «Варіант товару» parameter): a select of the shop's
// variant types (Колір, Розмір, Обʼєм…) loaded from /api/variantTypes, storing the type's name. Client field on
// Payload's useField and FieldLabel, utilities/api useJson.
'use client'

import { FieldLabel, useField } from '@payloadcms/ui'
import type { TextFieldClientComponent } from 'payload'
import React from 'react'

import { useJson } from '@/utilities/api'

export const VariantTypeSelect: TextFieldClientComponent = ({ field, path }) => {
  const { value, setValue } = useField<string>({ path })
  const { data, error } = useJson<{ docs?: { name: string; label: string }[] }>(
    '/api/variantTypes?limit=100&depth=0',
  )
  // null while loading; a failed load leaves an empty (usable) list
  const types = data ? (data.docs ?? []) : error ? [] : null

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
