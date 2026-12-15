// A money field typed in hryvnias for a number stored in kopecks (gift certificates, bonus entries): the manager
// writes «1000» or «49,90», the document keeps 100000 / 4990 — no schema change and no «коп.» on screen. Signed
// sums («−50») work for the bonus journal. Client component for a number field's admin Field; @payloadcms/ui
// useField and FieldLabel, Payload's own input styles.
'use client'

import { FieldDescription, FieldLabel, useField } from '@payloadcms/ui'
import type { NumberFieldClientComponent } from 'payload'
import React, { useState } from 'react'

const toText = (kop?: number | null) =>
  typeof kop === 'number' ? String(kop / 100).replace('.', ',') : ''

export const HryvniaField: NumberFieldClientComponent = ({ field, path, readOnly }) => {
  const { value, setValue, showError, errorMessage } = useField<number>({
    path: path ?? field.name,
  })
  // What the manager is typing (kept while the field has focus, so «49,» doesn't jump)
  const [draft, setDraft] = useState<string | null>(null)
  const label = typeof field.label === 'string' ? field.label : field.name
  const description =
    typeof field.admin?.description === 'string' ? field.admin.description : undefined

  return (
    <div className={`field-type number${showError ? ' error' : ''}`} style={{ flex: '1 1 auto' }}>
      <FieldLabel htmlFor={`field-${path}`} label={label} required={field.required} />
      <div className="field-type__wrap" style={{ position: 'relative' }}>
        <input
          disabled={readOnly || field.admin?.readOnly}
          id={`field-${path}`}
          inputMode="decimal"
          onBlur={() => setDraft(null)}
          onChange={(e) => {
            const text = e.target.value.replace(/[^\d,.\-−]/g, '')
            setDraft(text)
            const n = Number(text.replace('−', '-').replace(',', '.'))
            setValue(text.trim() === '' || Number.isNaN(n) ? null : Math.round(n * 100))
          }}
          style={{ paddingRight: 36 }}
          type="text"
          value={draft ?? toText(value)}
        />
        <span
          aria-hidden
          style={{
            position: 'absolute',
            right: 12,
            top: '50%',
            transform: 'translateY(-50%)',
            color: 'var(--theme-elevation-500)',
          }}
        >
          ₴
        </span>
      </div>
      {showError && <div className="field-error">{errorMessage}</div>}
      {description && <FieldDescription description={description} path={path} />}
    </div>
  )
}
