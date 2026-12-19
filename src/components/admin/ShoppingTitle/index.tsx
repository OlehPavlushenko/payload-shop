// «Назва для реклами в Google і Facebook» (meta.shoppingTitle in a product's «Google і соцмережі» tab, collections/
// Products) with «Згенерувати» like the Google title and description above it: it puts in what the feeds would build
// from the form as it is now — brand (the product's category of kind «brand») + name + what it is («Коротко під
// назвою») + volume (lib/shoppingTitle) — to correct by hand. Under the field a length line in the SEO fields' look:
// empty grey («підставимо самі»), up to 70 green (Google shows about that much), up to 150 amber (the rest is cut in
// ads), over 150 red. Client component: @payloadcms/ui useField, useFormFields, FieldLabel, TextInput. Styles: ./index.scss.
'use client'

import type { TextFieldClientComponent } from 'payload'
import { FieldLabel, TextInput, toast, useField, useFormFields } from '@payloadcms/ui'
import React, { useState } from 'react'

import { shoppingTitle } from '@/lib/shoppingTitle'

import './index.scss'

const VISIBLE = 70
const MAX = 150
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

export const ShoppingTitle: TextFieldClientComponent = ({ field, path, readOnly }) => {
  const { value, setValue, showError, errorMessage } = useField<string>({ path })
  const f = useFormFields(([fields]) => ({
    title: text(fields.title?.value),
    subtitle: text(fields['landing.subtitle']?.value),
    volume: text(fields['landing.volume']?.value),
    categories: (fields.categories?.value as (number | { id: number })[] | undefined) ?? [],
  }))
  const [busy, setBusy] = useState(false)

  async function generate() {
    setBusy(true)
    try {
      const ids = f.categories.map((c) => (typeof c === 'object' ? c.id : c)).filter(Boolean)
      let brand: string | null = null
      if (ids.length) {
        const q = new URLSearchParams({ depth: '0', limit: '1', 'select[title]': 'true' })
        ids.forEach((id, i) => q.set(`where[and][0][id][in][${i}]`, String(id)))
        q.set('where[and][1][kind][equals]', 'brand')
        const r = await fetch(`/api/categories?${q}`, { credentials: 'include' })
        brand = r.ok ? ((await r.json()).docs?.[0]?.title ?? null) : null
      }
      setValue(shoppingTitle({ title: f.title, brand, subtitle: f.subtitle, volume: f.volume }))
    } catch {
      toast.error('Не вдалося згенерувати — спробуйте ще раз')
    } finally {
      setBusy(false)
    }
  }

  const length = (value ?? '').trim().length
  // The SEO fields' length line, drawn the same way (pill + count + bar) so custom.scss tints all three alike: the
  // plugin's colour names in inline styles — red at 0 % = empty (grey), green, orange, red at 100 % = too long
  const state =
    length === 0
      ? { color: 'red', bar: 0, label: 'Порожньо — підставимо самі', hint: '' }
      : length <= VISIBLE
        ? { color: 'green', bar: length / MAX, label: 'Добре', hint: `${length} знаків` }
        : length <= MAX
          ? {
              color: 'orange',
              bar: length / MAX,
              label: 'Довгувато',
              hint: `${length} знаків — у рекламі видно перші ~${VISIBLE}`,
            }
          : {
              color: 'red',
              bar: 1,
              label: 'Задовго',
              hint: `${length} знаків, на ${length - MAX} більше за ${MAX}`,
            }

  return (
    <div className="field-type shopping-title">
      <div className="shopping-title__label">
        <FieldLabel label={field.label} path={path} />
        {!readOnly && (
          <span className="shopping-title__generate">
            {'  —  '}
            <button disabled={busy} onClick={() => void generate()} type="button">
              {busy ? 'Генеруємо…' : 'Згенерувати'}
            </button>
          </span>
        )}
      </div>
      <TextInput
        Error={errorMessage}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value)}
        path={path}
        readOnly={readOnly}
        showError={showError}
        value={value ?? ''}
      />
      <div style={{ alignItems: 'center', display: 'flex', width: '100%', marginTop: 10 }}>
        <div
          style={{
            backgroundColor: state.color,
            borderRadius: '2px',
            color: 'white',
            flexShrink: 0,
            lineHeight: 1,
            marginRight: '10px',
            padding: '4px 6px',
            whiteSpace: 'nowrap',
          }}
        >
          <small>{state.label}</small>
        </div>
        <div style={{ flexShrink: 0, lineHeight: 1, marginRight: '10px', whiteSpace: 'nowrap' }}>
          <small>{state.hint}</small>
        </div>
        <div
          style={{ backgroundColor: '#F3F3F3', height: '2px', position: 'relative', width: '100%' }}
        >
          <div
            style={{
              backgroundColor: state.color,
              height: '100%',
              left: 0,
              position: 'absolute',
              top: 0,
              width: `${state.bar * 100}%`,
            }}
          />
        </div>
      </div>
      {typeof field.admin?.description === 'string' && (
        <p className="shopping-title__hint">{field.admin.description}</p>
      )}
    </div>
  )
}
