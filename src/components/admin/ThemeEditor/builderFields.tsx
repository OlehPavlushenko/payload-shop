// The page builder's fields beyond plain inputs (client, ./PageBuilder's open section): a photo from Media (thumbnail,
// «Вибрати» opens Payload's media list where a new file can be uploaded too, «Прибрати»), a link to products /
// categories / forms (chips with their titles, «+ Додати» opens a search under them — ./builderSearch; one or many), and a list of rows
// (slides, cards: each row folds to its title, ↑ ↓ ✕, «+ Додати слайд», row limits) whose fields are these same ones.
// Plain text / number / switch / choice go to ./builderKit Field. Values are what Payload stores at depth 0 (ids).
// Uses @payloadcms/ui useListDrawer (photos), ../ui/useMediaThumbs, utilities/api; styles in ./index.scss (.page-builder__*).
'use client'

import { useListDrawer } from '@payloadcms/ui'
import type { CollectionSlug } from 'payload'
import React, { useEffect, useState } from 'react'

import type { QuickField } from '@/lib/admin/sections.server'
import { api } from '@/utilities/api'

import { mediaIdOf, thumbSrc, useMediaThumbs } from '../ui/useMediaThumbs'
import { Field, newId, titleOf } from './builderKit'
import { SearchPick } from './builderSearch'

type Row = Record<string, unknown> & { id?: string }

/** One field of a section or of a row, whatever its kind */
export function AnyField({
  f,
  value,
  onChange,
  onRow,
}: {
  f: QuickField
  value: unknown
  onChange: (v: unknown) => void
  /** A list's row was opened (its index) or closed (null): the preview shows that slide */
  onRow?: (index: number | null) => void
}) {
  if (f.type === 'upload') return <MediaField f={f} onChange={onChange} value={value} />
  if (f.type === 'relationship') return <RelField f={f} onChange={onChange} value={value} />
  if (f.type === 'array') return <RowsField f={f} onChange={onChange} onRow={onRow} value={value} />
  return <Field f={f} onChange={onChange} value={value} />
}

function Label({ f }: { f: QuickField }) {
  return (
    <span className="page-builder__label">
      {f.label}
      {f.required ? <i aria-label="обов’язково"> *</i> : null}
    </span>
  )
}

function Hint({ f }: { f: QuickField }) {
  return f.hint ? <small className="page-builder__hint">{f.hint}</small> : null
}

function MediaField({
  f,
  value,
  onChange,
}: {
  f: QuickField
  value: unknown
  onChange: (v: unknown) => void
}) {
  const id = mediaIdOf(value)
  const media = useMediaThumbs(id != null ? [id] : [])
  const [ListDrawer, , { openDrawer, closeDrawer }] = useListDrawer({
    collectionSlugs: [(f.relationTo ?? 'media') as CollectionSlug],
  })
  const src = id != null ? thumbSrc(media[id]) : undefined
  return (
    <div className="page-builder__field">
      <Label f={f} />
      <div className="page-builder__media">
        <button
          aria-label={id != null ? 'Змінити фото' : 'Вибрати фото'}
          className="page-builder__thumb"
          onClick={openDrawer}
          type="button"
        >
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element -- a 300 px admin thumbnail
            <img alt="" src={src} />
          ) : (
            <span>{id != null ? (media[id]?.failed ? 'Немає файлу' : '…') : 'Немає фото'}</span>
          )}
        </button>
        <span className="page-builder__media-tools">
          <button className="theme-editor__link" onClick={openDrawer} type="button">
            {id != null ? 'Змінити' : 'Вибрати'}
          </button>
          {id != null && !f.required && (
            <button className="theme-editor__link" onClick={() => onChange(null)} type="button">
              Прибрати
            </button>
          )}
        </span>
      </div>
      <Hint f={f} />
      <ListDrawer
        onSelect={({ doc }) => {
          onChange(Number(doc.id))
          closeDrawer()
        }}
      />
    </div>
  )
}

const idOf = (v: unknown): number | string | null =>
  typeof v === 'number' || typeof v === 'string'
    ? v
    : v && typeof v === 'object' && 'id' in v
      ? ((v as { id: number | string }).id ?? null)
      : null

/** Titles of the chosen docs of one collection (one request for the ids not known yet) */
function useTitles(rel: string, titleField: string, ids: (number | string)[]) {
  const [titles, setTitles] = useState<Record<string, string>>({})
  const missing = ids.filter((id) => !(String(id) in titles)).join(',')
  useEffect(() => {
    if (!missing) return
    let live = true
    const q = new URLSearchParams({
      depth: '0',
      limit: '100',
      'where[id][in]': missing,
      [`select[${titleField}]`]: 'true',
    })
    api<{ docs: Record<string, unknown>[] }>(`/api/${rel}?${q}`, undefined, {
      fallback: 'Не вдалося завантажити назви',
    })
      .then(({ docs }) => {
        if (!live) return
        setTitles((t) => {
          const next = { ...t }
          for (const id of missing.split(',')) next[id] = 'Немає (видалено?)'
          for (const d of docs) next[String(d.id)] = String(d[titleField] ?? d.id)
          return next
        })
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [missing, rel, titleField])
  return titles
}

function RelField({
  f,
  value,
  onChange,
}: {
  f: QuickField
  value: unknown
  onChange: (v: unknown) => void
}) {
  const rel = f.relationTo!
  const ids = (Array.isArray(value) ? value : value == null ? [] : [value])
    .map(idOf)
    .filter((x): x is number | string => x != null)
  const titles = useTitles(rel, f.titleField ?? 'id', ids)
  const [finding, setFinding] = useState(false)
  const set = (next: (number | string)[]) => onChange(f.hasMany ? next : (next[0] ?? null))
  return (
    <div className="page-builder__field">
      <Label f={f} />
      <ul className="page-builder__chips">
        {ids.map((id, i) => (
          <li key={`${id}:${i}`}>
            <span>{titles[String(id)] ?? '…'}</span>
            {f.hasMany && i > 0 && (
              <button
                aria-label="Раніше"
                onClick={() => {
                  const next = [...ids]
                  ;[next[i - 1], next[i]] = [next[i], next[i - 1]]
                  set(next)
                }}
                title="Раніше"
                type="button"
              >
                ←
              </button>
            )}
            <button
              aria-label="Прибрати"
              onClick={() => set(ids.filter((_, k) => k !== i))}
              title="Прибрати"
              type="button"
            >
              ×
            </button>
          </li>
        ))}
        <li className="page-builder__chip-add">
          <button
            aria-expanded={finding}
            className="theme-editor__link"
            onClick={() => setFinding(!finding)}
            type="button"
          >
            {f.hasMany ? '+ Додати' : ids.length ? 'Змінити' : 'Вибрати'}
          </button>
        </li>
      </ul>
      {finding && (
        <SearchPick
          chosen={ids}
          onClose={() => setFinding(false)}
          onPick={({ id }) => {
            const has = ids.some((x) => String(x) === String(id))
            if (!f.hasMany) {
              set([id])
              setFinding(false)
            } else set(has ? ids.filter((x) => String(x) !== String(id)) : [...ids, id])
          }}
          rel={rel}
          titleField={f.titleField ?? 'id'}
        />
      )}
      <Hint f={f} />
    </div>
  )
}

function RowsField({
  f,
  value,
  onChange,
  onRow,
}: {
  f: QuickField
  value: unknown
  onChange: (v: unknown) => void
  onRow?: (index: number | null) => void
}) {
  const rows = (Array.isArray(value) ? value : []) as Row[]
  const [open, setOpenState] = useState<string | null>(null)
  const setOpen = (k: string | null, i: number | null) => {
    setOpenState(k)
    onRow?.(i)
  }
  const keyOf = (r: Row, i: number) => String(r.id ?? i)
  const set = (next: Row[]) => onChange(next)
  const canAdd = f.maxRows == null || rows.length < f.maxRows
  const canRemove = rows.length > (f.minRows ?? 0)
  return (
    <div className="page-builder__field">
      <Label f={f} />
      <Hint f={f} />
      <ol className="page-builder__rows">
        {rows.map((r, i) => {
          const k = keyOf(r, i)
          const isOpen = open === k
          return (
            <li className={isOpen ? 'is-open' : undefined} key={k}>
              <div className="page-builder__rowhead">
                <button
                  aria-expanded={isOpen}
                  className="page-builder__rowname"
                  onClick={() => setOpen(isOpen ? null : k, isOpen ? null : i)}
                  type="button"
                >
                  <b>{`${f.rowLabel} ${i + 1}`}</b>
                  {titleOf(r) ? <span>{titleOf(r)}</span> : null}
                </button>
                <span className="page-builder__tools">
                  <button
                    aria-label="Вище"
                    disabled={i === 0}
                    onClick={() => {
                      const next = [...rows]
                      ;[next[i - 1], next[i]] = [next[i], next[i - 1]]
                      set(next)
                    }}
                    title="Вище"
                    type="button"
                  >
                    ↑
                  </button>
                  <button
                    aria-label="Нижче"
                    disabled={i === rows.length - 1}
                    onClick={() => {
                      const next = [...rows]
                      ;[next[i + 1], next[i]] = [next[i], next[i + 1]]
                      set(next)
                    }}
                    title="Нижче"
                    type="button"
                  >
                    ↓
                  </button>
                  <button
                    aria-label="Видалити"
                    disabled={!canRemove}
                    onClick={() => set(rows.filter((_, j) => j !== i))}
                    title={canRemove ? 'Видалити' : `Потрібно щонайменше ${f.minRows}`}
                    type="button"
                  >
                    ×
                  </button>
                </span>
              </div>
              {isOpen && (
                <div className="page-builder__rowbody">
                  {f.fields?.map((sub) => (
                    <AnyField
                      f={sub}
                      key={sub.name}
                      onChange={(v) =>
                        set(rows.map((x, j) => (j === i ? { ...x, [sub.name]: v } : x)))
                      }
                      value={r[sub.name]}
                    />
                  ))}
                </div>
              )}
            </li>
          )
        })}
      </ol>
      {canAdd && (
        <button
          className="theme-editor__link page-builder__rowadd"
          onClick={() => {
            const row: Row = { id: newId() }
            set([...rows, row])
            setOpen(row.id!, rows.length)
          }}
          type="button"
        >
          {`+ Додати: ${f.rowLabel?.toLowerCase()}`}
        </button>
      )}
    </div>
  )
}
