// The page builder's pieces: its shapes (BuilderData, targets, A/B marks, a page doc), block ids and copies, a
// section's title, the one changed section (oneChanged), save / load options for utilities/api, a doc from
// Payload's answer, and Field (one plain field of
// a section: text, number, switch, choice; photos, links and lists are in ./builderFields).
// Uses lib/admin/sections.server types.
'use client'

import React from 'react'

import type { BlockInfo, QuickField } from '@/lib/admin/sections.server'

export type BuilderTarget = {
  kind: 'pages' | 'categories'
  id: number
  label: string
  path: string
  /** Its sections in brief, for «Готові секції» (as saved when the builder opened) */
  sections: { id: string; type: string; title: string }[]
}
/** A section that is a variant of an A/B test (ab-tests.sections): the row says so — a B copy looked like a duplicate */
export type AbMark = { variant: 'a' | 'b'; test: string; live: boolean }
export type BuilderData = {
  targets: BuilderTarget[]
  blocks: { pages: BlockInfo[]; categories: BlockInfo[] }
  secret: string
  ab: Record<string, AbMark>
}

export type Block = Record<string, unknown> & { id: string; blockType: string }
export type Doc = { layout: Block[]; hidden: string[] }

export const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
export const snap = (d: Doc | null) => JSON.stringify(d)

/** The one section whose fields changed between two states (same sections in the same order, same hidden ones), or
 * null — then the preview renders the whole page again, else only that section (components/ThemePreview «section»). */
export function oneChanged(a: Doc | null, b: Doc): string | null {
  if (
    !a ||
    a.layout.length !== b.layout.length ||
    JSON.stringify(a.hidden) !== JSON.stringify(b.hidden)
  )
    return null
  let id: string | null = null
  for (let i = 0; i < b.layout.length; i++) {
    const x = a.layout[i]!
    const y = b.layout[i]!
    if (x.id !== y.id) return null
    if (JSON.stringify(x) === JSON.stringify(y)) continue
    if (id) return null
    id = y.id
  }
  return id
}

/** A copy without the ids of its rows (arrays inside get new ones from Payload), with a new id of its own. */
export function copyBlock(b: Block): Block {
  const strip = (v: unknown): unknown =>
    Array.isArray(v)
      ? v.map(strip)
      : v && typeof v === 'object'
        ? Object.fromEntries(
            Object.entries(v as Record<string, unknown>)
              .filter(([k]) => k !== 'id')
              .map(([k, x]) => [k, strip(x)]),
          )
        : v
  return { ...(strip(b) as Block), id: newId() }
}

export const TITLE_KEYS = ['blockName', 'heading', 'title', 'label', 'eyebrow', 'text']
export function titleOf(b: Record<string, unknown>, depth = 0): string {
  for (const k of TITLE_KEYS) {
    const v = b[k]
    if (typeof v === 'string' && v.trim()) return v.replace(/\*/g, '').replace(/\s+/g, ' ').trim()
  }
  if (depth < 1) {
    for (const v of Object.values(b)) {
      if (Array.isArray(v) && v[0] && typeof v[0] === 'object') {
        const t = titleOf(v[0] as Record<string, unknown>, depth + 1)
        if (t) return t
      }
    }
  }
  return ''
}

/** Saving a Payload document: PATCH, Payload's field errors become «…: Назва, Опис». */
export const SAVE = { method: 'PATCH', fallback: 'Не вдалося зберегти' }
export const LOAD = { fallback: 'Не вдалося завантажити сторінку' }

export function docOf(raw: { layout?: unknown; hiddenSections?: unknown }): Doc {
  const layout = (Array.isArray(raw.layout) ? raw.layout : []) as Block[]
  const ids = new Set(layout.map((b) => b.id))
  const hidden = Array.isArray(raw.hiddenSections)
    ? (raw.hiddenSections as unknown[]).filter(
        (x): x is string => typeof x === 'string' && ids.has(x),
      )
    : []
  return { layout, hidden }
}

export function Field({
  f,
  value,
  onChange,
}: {
  f: QuickField
  value: unknown
  onChange: (v: unknown) => void
}) {
  if (f.type === 'checkbox')
    return (
      <label className="page-builder__check">
        <input checked={!!value} onChange={(e) => onChange(e.target.checked)} type="checkbox" />
        <span>{f.label}</span>
      </label>
    )
  return (
    <label className="page-builder__field">
      <span>
        {f.label}
        {f.required ? <i aria-label="обов’язково"> *</i> : null}
      </span>
      {f.type === 'text' ? (
        // One line of text that wraps and grows instead of hiding the end of a long heading (Enter adds no line)
        <textarea
          className="page-builder__grow"
          onChange={(e) => onChange(e.target.value.replace(/\n/g, ' '))}
          onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
          rows={1}
          value={String(value ?? '')}
        />
      ) : f.type === 'textarea' ? (
        <textarea onChange={(e) => onChange(e.target.value)} rows={3} value={String(value ?? '')} />
      ) : f.type === 'select' ? (
        <select onChange={(e) => onChange(e.target.value || null)} value={String(value ?? '')}>
          <option value="">—</option>
          {f.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          inputMode="decimal"
          onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))}
          type="number"
          value={value == null ? '' : String(value)}
        />
      )}
      {f.hint ? <small className="page-builder__hint">{f.hint}</small> : null}
    </label>
  )
}
