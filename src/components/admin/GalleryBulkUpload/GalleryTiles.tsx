// The product «Фото» as tiles (inside ./index.tsx, over the same `gallery` array — no schema change): a grid of
// square thumbnails, the first marked «Головне»; drag a tile to change the order (on touch screens and from the
// keyboard: the ← → buttons on it), «×» removes it, a click opens that photo's own row under the grid (video cover,
// «Показувати для варіанта»). Payload's own rows stay the editor: CSS hides all but the opened one (and rows with
// errors), its «Згорнути все» and «Додати» (the «+» tile and «з медіатеки» do that). Read-only staff see the tiles
// and open a row read-only. Client component: @payloadcms/ui useForm (moveFieldRow, removeFieldRow, addFieldRow, dispatchFields,
// getField), useFormFields; thumbnails from /api/media (one request for the missing ids).
'use client'

import { useForm, useFormFields } from '@payloadcms/ui'
import React, { useEffect, useMemo, useRef, useState } from 'react'

type Media = {
  id: number
  /** the request for it failed: the tile says so instead of waiting forever */
  failed?: boolean
  url?: string
  filename?: string
  mimeType?: string
  sizes?: { thumbnail?: { url?: string } }
}
type Item = { id: string; image: number | null; video: number | null }
type Props = { path: string; canEdit: boolean; busy: boolean; onPick: () => void }

const idOf = (v: unknown): number | null =>
  typeof v === 'number' ? v : typeof v === 'object' && v ? ((v as Media).id ?? null) : null

const DRAG = 'application/x-gallery-tile'

export function GalleryTiles({ path, canEdit, busy, onPick }: Props) {
  const { moveFieldRow, removeFieldRow, addFieldRow, dispatchFields, getField } = useForm()
  // The rows as one string, so the tiles re-render only when a row, its photo or its video changes
  const key = useFormFields(([f]) => {
    const rows = (f[path]?.rows ?? []) as { id: string }[]
    return JSON.stringify(
      rows.map((r, i) => ({
        id: r.id,
        image: idOf(f[`${path}.${i}.image`]?.value),
        video: idOf(f[`${path}.${i}.video`]?.value),
      })),
    )
  })
  const items = useMemo(() => JSON.parse(key) as Item[], [key])
  const [media, setMedia] = useState<Record<number, Media>>({})
  const [open, setOpen] = useState<string | null>(null)
  const [dragFrom, setDragFrom] = useState<number | null>(null)
  const [dropAt, setDropAt] = useState<number | null>(null)
  // «з медіатеки»: the row count at the click — the new row is opened once there are more rows
  const openNew = useRef<number | null>(null)

  // Thumbnails for the ids not loaded yet
  const missing = items
    .flatMap((it) => [it.image, it.video])
    .filter((id): id is number => id != null && !media[id])
  const missingKey = [...new Set(missing)].join(',')
  useEffect(() => {
    if (!missingKey) return
    let live = true
    const ids = missingKey.split(',').map(Number)
    fetch(
      `/api/media?depth=0&limit=100&where[id][in]=${missingKey}&select[url]=true&select[filename]=true&select[mimeType]=true&select[sizes][thumbnail][url]=true`,
      { credentials: 'include' },
    )
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((d: { docs?: Media[] }) => {
        if (!live) return
        setMedia((m) => {
          const next = { ...m }
          for (const id of ids) next[id] = { id, failed: true }
          for (const doc of d.docs ?? []) next[doc.id] = doc
          return next
        })
      })
      .catch(() => {
        if (!live) return
        setMedia((m) => {
          const next = { ...m }
          for (const id of ids) next[id] = { id, failed: true }
          return next
        })
      })
    return () => {
      live = false
    }
  }, [missingKey])

  /** Opens one row under the grid (Payload's row, expanded), or closes it. */
  const show = (rowId: string | null) => {
    setOpen(rowId)
    if (!rowId) return
    const rows = (getField(path)?.rows ?? []) as { id: string; collapsed?: boolean }[]
    dispatchFields({
      type: 'SET_ROW_COLLAPSED',
      path,
      updatedRows: rows.map((r) => ({ ...r, collapsed: r.id !== rowId })),
    })
    // the row opens under the grid — with many photos below the screen: bring it into view
    const index = rows.findIndex((r) => r.id === rowId)
    // after it has unfolded (its height is known then); scroll-margin keeps it below the sticky document bar
    window.setTimeout(
      () =>
        document
          .getElementById(`${path.split('.').join('-')}-row-${index}`)
          ?.scrollIntoView({ block: 'start', behavior: 'smooth' }),
      350,
    )
  }

  // «з медіатеки» added an empty row: open it once it is in the form
  useEffect(() => {
    if (openNew.current == null || items.length <= openNew.current) return
    openNew.current = null
    show(items[items.length - 1].id)
    // only when the rows change
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items])

  const move = (from: number, to: number, keepFocus = false) => {
    if (to < 0 || to >= items.length || from === to) return
    moveFieldRow({ path, moveFromIndex: from, moveToIndex: to })
    // ← / →: the focus follows the tile (its arrow may turn off at the edge)
    if (keepFocus)
      window.requestAnimationFrame(() =>
        document
          .querySelectorAll<HTMLElement>('.gallery-tiles__tile .gallery-tiles__open')
          [to]?.focus(),
      )
  }

  const openIndex = items.findIndex((it) => it.id === open)
  const field = `#field-${path.replace(/\./g, '__')}`
  const prefix = `${path.split('.').join('-')}-row-`
  // Payload's row wrapper carries the id (gallery-row-N), the collapsible inside it the row classes
  const rows = `${field} [id^="${prefix}"]:has(.array-field__row):not(:has(.array-field__row--has-errors))`

  return (
    <>
      <style>{`${rows}${openIndex >= 0 ? `:not(#${prefix}${openIndex})` : ''},${field} .array-field__header-actions,${field} .array-field__add-row{display:none}`}</style>
      <ul aria-label="Фото товару" className="gallery-tiles">
        {items.map((it, i) => {
          const img = it.image != null ? media[it.image] : undefined
          const src = img?.sizes?.thumbnail?.url || img?.url
          const name = (it.video != null ? media[it.video]?.filename : null) ?? img?.filename
          return (
            <li
              className={[
                'gallery-tiles__tile',
                it.id === open && 'is-open',
                dragFrom === i && 'is-dragging',
                dropAt === i && dragFrom !== i && 'is-drop',
              ]
                .filter(Boolean)
                .join(' ')}
              draggable={canEdit}
              key={it.id}
              onDragEnd={() => {
                setDragFrom(null)
                setDropAt(null)
              }}
              onDragOver={(e) => {
                if (!e.dataTransfer.types.includes(DRAG)) return
                e.preventDefault()
                e.stopPropagation()
                setDropAt(i)
              }}
              onDragStart={(e) => {
                e.dataTransfer.setData(DRAG, String(i))
                e.dataTransfer.effectAllowed = 'move'
                setDragFrom(i)
              }}
              onDrop={(e) => {
                if (!e.dataTransfer.types.includes(DRAG)) return
                e.preventDefault()
                e.stopPropagation()
                move(Number(e.dataTransfer.getData(DRAG)), i)
                setDragFrom(null)
                setDropAt(null)
              }}
              title={name}
            >
              <button
                aria-expanded={it.id === open}
                aria-label={`${it.video != null ? 'Відео' : 'Фото'} ${i + 1}${name ? `, ${name}` : ''}${canEdit ? ' — змінити' : ' — подробиці'}`}
                className="gallery-tiles__open"
                onClick={() => show(it.id === open ? null : it.id)}
                type="button"
              >
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a 300 px admin thumbnail
                  <img alt="" draggable={false} loading="lazy" src={src} />
                ) : (
                  <span className="gallery-tiles__empty">
                    {it.image == null
                      ? 'Оберіть фото'
                      : img?.failed
                        ? 'Фото не завантажилось'
                        : '…'}
                  </span>
                )}
                {i === 0 && <span className="gallery-tiles__main">Головне</span>}
                {it.video != null && (
                  <span aria-hidden className="gallery-tiles__video">
                    ▶
                  </span>
                )}
              </button>
              {canEdit && (
                <span className="gallery-tiles__tools">
                  <button
                    aria-label={`Фото ${i + 1}: раніше`}
                    disabled={i === 0}
                    onClick={() => move(i, i - 1, true)}
                    type="button"
                  >
                    ←
                  </button>
                  <button
                    aria-label={`Фото ${i + 1}: пізніше`}
                    disabled={i === items.length - 1}
                    onClick={() => move(i, i + 1, true)}
                    type="button"
                  >
                    →
                  </button>
                  <button
                    aria-label={`Прибрати фото ${i + 1}`}
                    className="gallery-tiles__remove"
                    onClick={() => {
                      if (it.id === open) setOpen(null)
                      removeFieldRow({ path, rowIndex: i })
                    }}
                    type="button"
                  >
                    ×
                  </button>
                </span>
              )}
            </li>
          )
        })}
        {canEdit && (
          <li className="gallery-tiles__add">
            <button disabled={busy} onClick={onPick} type="button">
              <span aria-hidden>+</span>
              Додати
            </button>
            <button
              className="gallery-tiles__library"
              onClick={() => {
                openNew.current = items.length
                addFieldRow({ path, schemaPath: path, rowIndex: items.length })
              }}
              type="button"
            >
              з медіатеки
            </button>
          </li>
        )}
      </ul>
    </>
  )
}
