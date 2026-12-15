// «Секції» of an A/B test (collections/AbTests `sections`, json {blockId: 'a' | 'b'}): the chosen page's / landing's
// sections in their order (GET /api/ab-tests/sections), each with «Обом · Лише A · Лише B». The usual way: duplicate
// a section on the page (another heading, photo or order of blocks), mark the old one «Лише A» and the copy «Лише B».
// Hidden for a theme test. Client component; @payloadcms/ui useField, the shared admin controls, ./index.scss.
'use client'

import { FieldLabel, useField } from '@payloadcms/ui'
import type { JSONFieldClientComponent } from 'payload'
import React, { useEffect, useState } from 'react'

import '../ui/controls.scss'
import './index.scss'

type Row = { id: string; type: string; label: string; title: string }
type Marks = Record<string, 'a' | 'b'>
const idOf = (v: unknown) =>
  (v && typeof v === 'object' ? (v as { id: number }).id : (v as number | null | undefined)) ?? null
const CHOICES: { v: '' | 'a' | 'b'; label: string }[] = [
  { v: '', label: 'Обом' },
  { v: 'a', label: 'Лише A' },
  { v: 'b', label: 'Лише B' },
]

export const AbSections: JSONFieldClientComponent = ({ field, path, readOnly }) => {
  const { value, setValue } = useField<Marks | null>({ path: path ?? field.name })
  const kind = useField<string>({ path: 'kind' }).value
  const page = idOf(useField<unknown>({ path: 'page' }).value)
  const category = idOf(useField<unknown>({ path: 'category' }).value)
  const status = useField<string>({ path: 'status' }).value
  const owner = page ? `page=${page}` : category ? `category=${category}` : ''
  const [rows, setRows] = useState<{ owner: string; list: Row[] } | null>(null)

  useEffect(() => {
    if (!owner || kind === 'theme') return
    let live = true
    fetch(`/api/ab-tests/sections?${owner}`, { credentials: 'include' })
      .then((r) => r.json())
      .then((d) => live && setRows({ owner, list: d.sections ?? [] }))
      .catch(() => live && setRows({ owner, list: [] }))
    return () => {
      live = false
    }
  }, [owner, kind])

  if (kind === 'theme') return null
  const marks: Marks = value && typeof value === 'object' ? value : {}
  const list = rows?.owner === owner ? rows.list : null
  const locked = readOnly || status === 'running' || status === 'done'
  const set = (id: string, v: '' | 'a' | 'b') => {
    const next = { ...marks }
    if (v) next[id] = v
    else delete next[id]
    setValue(next)
  }

  return (
    <div className="ab-sections field-type">
      <FieldLabel label="Секції: хто що бачить" />
      {!owner ? (
        <p className="op-muted">Оберіть сторінку або категорію вище — тут з’являться її секції.</p>
      ) : !list ? (
        <div aria-busy className="ab-sections__loading" />
      ) : !list.length ? (
        <p className="op-muted">На сторінці немає секцій.</p>
      ) : (
        <>
          <p className="op-muted">
            Зазвичай: продублюйте секцію на сторінці й змініть копію (заголовок, фото, місце), потім
            позначте оригінал «Лише A», а копію — «Лише B». Секції «Лише B» відвідувачі не бачать,
            поки експеримент не запущено.
            {locked && ' Поки експеримент іде, позначки не змінюються — зупиніть його.'}
          </p>
          <ol className="ab-sections__list">
            {list.map((r, i) => {
              const v = marks[r.id] ?? ''
              return (
                <li className={`ab-sections__row${v ? ` is-${v}` : ''}`} key={r.id || i}>
                  <span className="ab-sections__n">{i + 1}</span>
                  <span className="ab-sections__name">
                    <b>{r.label}</b>
                    <span>{r.title && r.title !== r.label ? r.title : ' '}</span>
                  </span>
                  <span
                    className="ab-sections__seg"
                    role="radiogroup"
                    aria-label={`Хто бачить «${r.title || r.label}»`}
                  >
                    {CHOICES.map((c) => (
                      <button
                        aria-checked={v === c.v}
                        className={v === c.v ? 'is-on' : ''}
                        disabled={locked}
                        key={c.v || 'both'}
                        onClick={() => set(r.id, c.v)}
                        role="radio"
                        type="button"
                      >
                        {c.label}
                      </button>
                    ))}
                  </span>
                </li>
              )
            })}
          </ol>
        </>
      )}
    </div>
  )
}
