// The theme editor's pieces: its shapes (Draft, Picture, Props), the look keys, the content links, preview devices,
// a colour row (picker, hex, «↺» back to the preset), a picture row (logo / favicon upload into Media) and Segment
// (a radio row of choices; null = «як у наборі»).
// Uses lib/theme, themes/presets.
'use client'

import React, { useRef, useState } from 'react'

import { type BuilderData } from './PageBuilder'
import { isHex } from '@/lib/theme'
import { FONT_CHOICES } from '@/themes/presets'

import '@/components/admin/ThemePresets/index.scss'

export type Picture = { id: number | string; url: string; name: string }

export type Draft = {
  preset: string | null
  accent: string | null
  radius: string | null
  buttons: string | null
  headerLayout: string | null
  cardStyle: string | null
  productLayout: string | null
  footerStyle: string | null
  colors: Record<string, string | null>
  fonts: { heading: string | null; body: string | null; accent: string | null }
  grain: string | null
}

/** The shape and layout choices («Лише набір» clears them with the colours). */
export const LOOK_KEYS = [
  'buttons',
  'headerLayout',
  'cardStyle',
  'productLayout',
  'footerStyle',
] as const

export type Props = {
  initial: Draft
  logo: Picture | null
  favicon: Picture | null
  pages: { path: string; label: string }[]
  builder: BuilderData
}

/** Where the header / footer texts live (the «Шапка й підвал» section) */
export const CONTENT_LINKS = [
  { href: '/admin/globals/header', label: 'Меню', text: 'пункти меню й випадаючі списки' },
  {
    href: '/admin/globals/header',
    label: 'Оголошення й біжучий рядок',
    text: 'над шапкою й під меню',
  },
  {
    href: '/admin/globals/search-panel',
    label: 'Пошук на сайті',
    text: 'популярні запити й панель пошуку',
  },
  {
    href: '/admin/globals/footer',
    label: 'Підвал',
    text: 'колонки посилань, контакти, соцмережі, кнопка звʼязку',
  },
]

export const DEVICES = {
  desktop: { label: 'Компʼютер', width: 1280 },
  phone: { label: 'Телефон', width: 390 },
} as const
export type Device = keyof typeof DEVICES

export const fontLabel = (key: string) =>
  FONT_CHOICES.find((f) => f.key === key)?.label.split(' — ')[0] ?? key

/** One colour: the picker, the hex code and «↺» back to the preset's colour (kept in place, hidden when unset). */
export function ColorRow({
  label,
  value,
  fallback,
  onChange,
}: {
  label: string
  value: string | null
  fallback: string
  onChange: (v: string | null) => void
}) {
  const [text, setText] = useState(value ?? '')
  // A change from outside (picker, preset, «Скасувати») replaces what was typed
  const [seen, setSeen] = useState(value)
  if (seen !== value) {
    setSeen(value)
    setText(value ?? '')
  }
  const bad = !!text && !isHex(text)
  return (
    <div className="theme-editor__color">
      <input
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
        type="color"
        value={value && isHex(value) ? value : fallback}
      />
      <span className="theme-editor__color-name">{label}</span>
      <input
        aria-invalid={bad || undefined}
        className="theme-editor__hex"
        onBlur={() => bad && setText(value ?? '')}
        onChange={(e) => {
          const v = e.target.value.trim()
          setText(v)
          if (!v) onChange(null)
          else if (isHex(v)) onChange(v.toLowerCase())
        }}
        placeholder={fallback}
        spellCheck={false}
        value={text}
      />
      <button
        aria-label={`${label}: як у наборі`}
        className="theme-editor__reset"
        data-hidden={!value || undefined}
        onClick={() => onChange(null)}
        title="Як у наборі"
        type="button"
      >
        ↺
      </button>
    </div>
  )
}

/** Logo / favicon: the picture, «Завантажити» and «Прибрати». Uploads into Media right away; saved with the theme. */
export function PictureRow({
  label,
  hint,
  value,
  onChange,
  accept,
}: {
  label: string
  hint: string
  value: Picture | null
  onChange: (p: Picture | null) => void
  accept: string
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const upload = async (file: File) => {
    setBusy(true)
    setError(null)
    try {
      const form = new FormData()
      form.append('file', file)
      form.append('_payload', JSON.stringify({ alt: label }))
      const r = await fetch('/api/media', { method: 'POST', credentials: 'include', body: form })
      const j = await r.json().catch(() => ({}))
      if (!r.ok || !j.doc) throw new Error(j.errors?.[0]?.message || 'Не вдалося завантажити файл')
      onChange({ id: j.doc.id, url: j.doc.url ?? '', name: j.doc.filename ?? file.name })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }
  return (
    <div className="theme-editor__picture">
      <span className="theme-editor__thumb">
        {value?.url ? (
          // eslint-disable-next-line @next/next/no-img-element -- an admin thumbnail of any upload, SVG too
          <img alt="" src={value.url} />
        ) : (
          <small>немає</small>
        )}
      </span>
      <div>
        <b>{label}</b>
        <small>{error ?? hint}</small>
        <div className="theme-editor__picture-actions">
          <button
            className="theme-editor__link"
            disabled={busy}
            onClick={() => input.current?.click()}
            type="button"
          >
            {busy ? 'Завантажуємо…' : value ? 'Замінити' : 'Завантажити'}
          </button>
          {value && (
            <button className="theme-editor__link" onClick={() => onChange(null)} type="button">
              Прибрати
            </button>
          )}
        </div>
        <input
          accept={accept}
          hidden
          onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
          ref={input}
          type="file"
        />
      </div>
    </div>
  )
}

/** A radio row of choices (null = as in the preset); `shape` draws the button-shape sample before each label. */
export function Segment<V extends string>({
  label,
  value,
  options,
  onPick,
  shape = false,
}: {
  label: string
  value: V | null | undefined
  options: readonly (readonly [V | null, string])[]
  onPick: (v: V | null) => void
  shape?: boolean
}) {
  return (
    <div className="theme-editor__segment" role="radiogroup" aria-label={label}>
      {options.map(([v, l]) => (
        <button
          aria-checked={value === v}
          key={l}
          onClick={() => onPick(v)}
          role="radio"
          type="button"
        >
          {shape && <i data-shape={v ?? 'radius'} />}
          {l}
        </button>
      ))}
    </div>
  )
}
