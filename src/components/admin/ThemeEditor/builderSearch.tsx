// The page builder's picker for products / categories / forms (client, ./builderFields RelField): a search box under
// the field's chips and up to 20 matches by title (published docs, REST /api/<collection>); a click adds the match
// (many) or puts it in place (one) — chosen ones are ticked. Our own list views (products with prices in the rows,
// categories as a tree) are not opened here: a picker can't change a price or leave the builder by a stray click.
// Uses utilities/api; styles in ./index.scss (.page-builder__search).
'use client'

import React, { useEffect, useRef, useState } from 'react'

import { api } from '@/utilities/api'

type Hit = { id: number | string; title: string }

export function SearchPick({
  rel,
  titleField,
  chosen,
  onPick,
  onClose,
}: {
  rel: string
  titleField: string
  /** Ids already in the field: ticked in the list */
  chosen: (number | string)[]
  onPick: (hit: Hit) => void
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<Hit[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.focus(), [])

  useEffect(() => {
    let live = true
    const t = window.setTimeout(
      () => {
        const p = new URLSearchParams({
          depth: '0',
          limit: '20',
          sort: titleField,
          [`select[${titleField}]`]: 'true',
        })
        if (q.trim()) p.set(`where[${titleField}][like]`, q.trim())
        api<{ docs: Record<string, unknown>[] }>(`/api/${rel}?${p}`, undefined, {
          fallback: 'Не вдалося знайти',
        })
          .then(({ docs }) => {
            if (!live) return
            setError(null)
            setHits(
              docs.map((d) => ({
                id: d.id as number | string,
                title: String(d[titleField] ?? d.id),
              })),
            )
          })
          .catch((e) => live && setError((e as Error).message))
      },
      q ? 250 : 0,
    )
    return () => {
      live = false
      window.clearTimeout(t)
    }
  }, [q, rel, titleField])

  const isChosen = (id: number | string) => chosen.some((x) => String(x) === String(id))
  return (
    <div
      className="page-builder__search"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          onClose()
        }
      }}
    >
      <div className="page-builder__search-head">
        <input
          aria-label="Пошук за назвою"
          onChange={(e) => setQ(e.target.value)}
          placeholder="Пошук за назвою"
          ref={input}
          type="search"
          value={q}
        />
        <button className="theme-editor__link" onClick={onClose} type="button">
          Готово
        </button>
      </div>
      {/* The list keeps its height while results change: no jump under the field */}
      <ul aria-busy={hits === null} className="page-builder__search-list">
        {error ? (
          <li className="page-builder__search-note">{error}</li>
        ) : hits === null ? (
          <li className="page-builder__search-note">Шукаємо…</li>
        ) : !hits.length ? (
          <li className="page-builder__search-note">Нічого не знайдено</li>
        ) : (
          hits.map((h) => (
            <li key={h.id}>
              <button aria-pressed={isChosen(h.id)} onClick={() => onPick(h)} type="button">
                <span>{h.title}</span>
                {isChosen(h.id) ? <b aria-hidden>✓</b> : null}
              </button>
            </li>
          ))
        )}
      </ul>
    </div>
  )
}
