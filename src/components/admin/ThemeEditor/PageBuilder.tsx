// «Сторінки» in the theme editor (client, ./Editor's second tab): one page at a time — Головна, the other pages, the
// category landings — as a list of its sections. Drag a row (or ↑ ↓) to reorder, the eye hides a section without
// deleting it (the doc's `hiddenSections`, utilities/visibleSections), «Дублювати» copies it (the usual start of an A/B
// test), «Видалити», a click opens the section's fields in place (lib/admin/sections.server blockCatalog: texts,
// numbers, switches, choices, photos, products / categories, lists of slides or cards — ./builderFields) and scrolls the preview to it; «Усі поля» opens the full editor in a new tab;
// «+ Додати секцію» (at the end / after the open one, or «+» on the line between two rows) picks a block from pictures
// (the template's twin blocks are not offered, a block without a picture gets a neutral sketch). A click on a section
// in the preview opens its row here; ↶ ↷ undo / redo the changes. A section of an A/B test is marked «A/B · варіант B».
// Pages have drafts: every change is saved as a draft (REST PATCH ?draft=true, debounced) and the preview — the page
// in Next draft mode (/next/preview) — refreshes in place (components/ThemePreview «refresh»); «Опублікувати» makes it
// live, «Скасувати зміни» puts the published version back. Category landings have no drafts: «Зберегти» saves them
// and the preview shows the result after it. Uses the Payload REST API; styles in ./index.scss (.page-builder).
// Parts: usePageBuilder (state and actions), builderKit (shapes, helpers, Field), BlockChooser.
'use client'

import React from 'react'

import { type BuilderData, titleOf } from './builderKit'
import { AnyField } from './builderFields'
import { BlockChooser } from './BlockChooser'
import { usePageBuilder } from './usePageBuilder'
import { askConfirm } from '@/components/admin/ui/askConfirm'

export type { AbMark, BuilderData, BuilderTarget } from './builderKit'

export function PageBuilder({
  data,
  preview,
  post,
}: {
  data: BuilderData
  /** Load this address in the preview frame */
  preview: (src: string) => void
  /** A message to the storefront in the frame (components/ThemePreview) */
  post: (msg: Record<string, unknown>) => void
}) {
  const {
    add,
    at,
    canRedo,
    canUndo,
    catalog,
    choose,
    chooseAt,
    dirty,
    pending,
    discard,
    doc,
    drag,
    duplicate,
    info,
    isPage,
    layout,
    move,
    open,
    publish,
    redo,
    reload,
    remove,
    setAt,
    setChoose,
    setDrag,
    setField,
    setOpen,
    setStatus,
    status,
    target,
    toggle,
    undo,
  } = usePageBuilder({ data, preview, post })

  if (!target) return <p className="page-builder__empty">Немає сторінок із секціями.</p>

  return (
    <div className="page-builder">
      <div className="page-builder__top">
        <div className="page-builder__pick">
          <label className="theme-editor__field">
            <span>Сторінка</span>
            <select
              onChange={async (e) => {
                const next = Number(e.target.value)
                if (
                  dirty &&
                  !isPage &&
                  !(await askConfirm({
                    title: 'Перейти без збереження?',
                    text: 'Зміни лендингу не збережено — вони пропадуть.',
                    ok: 'Перейти',
                    danger: true,
                  }))
                )
                  return
                setOpen(null)
                setStatus(null)
                setAt(next)
              }}
              value={at}
            >
              {data.targets.map((t, i) => (
                <option key={`${t.kind}:${t.id}`} value={i}>
                  {t.kind === 'categories' ? `Лендинг: ${t.label}` : t.label}
                </option>
              ))}
            </select>
          </label>
          <span className="page-builder__history">
            <button
              aria-label="Скасувати останню дію"
              disabled={!canUndo}
              onClick={undo}
              title="Скасувати останню дію (Ctrl+Z)"
              type="button"
            >
              <svg
                aria-hidden
                fill="none"
                height="18"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                viewBox="0 0 24 24"
                width="18"
              >
                <path d="M9 14 4 9l5-5" />
                <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
              </svg>
            </button>
            <button
              aria-label="Повернути дію"
              disabled={!canRedo}
              onClick={redo}
              title="Повернути дію (Ctrl+Shift+Z)"
              type="button"
            >
              <svg
                aria-hidden
                fill="none"
                height="18"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                viewBox="0 0 24 24"
                width="18"
              >
                <path d="m15 14 5-5-5-5" />
                <path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />
              </svg>
            </button>
          </span>
        </div>
        <p className="theme-editor__hint">
          Клік по секції в перегляді або в списку — її поля; перетягніть, щоб змінити порядок; око —
          сховати.
          {isPage ? ' Зміни йдуть у чернетку, покупці побачать їх після «Опублікувати».' : ''}
        </p>
      </div>

      {/* The list and, over it, the block chooser: the chooser ends where the list does, above the status and buttons */}
      <div className="page-builder__main">
        <div className="page-builder__list theme-editor__scroll">
          {!doc ? (
            <div aria-busy className="page-builder__loading" />
          ) : (
            <ol>
              {layout.map((b, i) => {
                const meta = info(b.blockType)
                const hidden = doc.hidden.includes(b.id)
                const isOpen = open === b.id
                const title = titleOf(b)
                return (
                  <li
                    className={`page-builder__row${hidden ? ' is-hidden' : ''}${isOpen ? ' is-open' : ''}${drag?.over === i && drag.from !== i ? ' is-over' : ''}`}
                    data-row={b.id}
                    draggable
                    key={b.id}
                    onDragEnd={() => setDrag(null)}
                    onDragOver={(e) => {
                      e.preventDefault()
                      if (drag && drag.over !== i) setDrag({ ...drag, over: i })
                    }}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = 'move'
                      setDrag({ from: i, over: i })
                    }}
                    onDrop={(e) => {
                      e.preventDefault()
                      if (drag) move(drag.from, i)
                      setDrag(null)
                    }}
                  >
                    {i > 0 && (
                      // On the line between two rows: a new section goes exactly here
                      <button
                        aria-label="Додати секцію сюди"
                        className="page-builder__insert"
                        onClick={() => chooseAt(i)}
                        title="Додати секцію сюди"
                        type="button"
                      >
                        <span>+</span>
                      </button>
                    )}
                    <div className="page-builder__head">
                      <span aria-hidden className="page-builder__grip" title="Перетягніть">
                        ⋮⋮
                      </span>
                      <button
                        aria-expanded={isOpen}
                        className="page-builder__name"
                        onClick={() => {
                          setOpen(isOpen ? null : b.id)
                          if (!isOpen && !hidden) post({ type: 'theme-preview-focus', id: b.id })
                        }}
                        type="button"
                      >
                        <b>{meta?.label ?? b.blockType}</b>
                        {(hidden || (title && title !== meta?.label)) && (
                          <span>{hidden ? 'Сховано' : title}</span>
                        )}
                        {data.ab[b.id] ? (
                          <small
                            className="page-builder__ab"
                            title={`Експеримент «${data.ab[b.id]!.test}»`}
                          >
                            {`A/B · варіант ${data.ab[b.id]!.variant.toUpperCase()}`}
                            {data.ab[b.id]!.variant === 'b' && !data.ab[b.id]!.live
                              ? ' · на сайті не видно, поки тест не запущено'
                              : ''}
                          </small>
                        ) : null}
                      </button>
                      <span className="page-builder__tools">
                        <button
                          aria-label="Вище"
                          disabled={i === 0}
                          onClick={() => move(i, i - 1)}
                          title="Вище"
                          type="button"
                        >
                          ↑
                        </button>
                        <button
                          aria-label="Нижче"
                          disabled={i === layout.length - 1}
                          onClick={() => move(i, i + 1)}
                          title="Нижче"
                          type="button"
                        >
                          ↓
                        </button>
                        <button
                          aria-label={hidden ? 'Показати' : 'Сховати'}
                          aria-pressed={hidden}
                          onClick={() => toggle(b.id)}
                          title={hidden ? 'Показати' : 'Сховати'}
                          type="button"
                        >
                          <svg aria-hidden height="16" viewBox="0 0 24 24" width="16">
                            <path
                              d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.8"
                            />
                            <circle
                              cx="12"
                              cy="12"
                              fill="none"
                              r="3"
                              stroke="currentColor"
                              strokeWidth="1.8"
                            />
                            {hidden && (
                              <path d="M4 20 20 4" stroke="currentColor" strokeWidth="1.8" />
                            )}
                          </svg>
                        </button>
                      </span>
                    </div>
                    {isOpen && (
                      <div className="page-builder__body">
                        {meta?.fields.length ? (
                          meta.fields.map((f) => (
                            <AnyField
                              f={f}
                              key={f.name}
                              onChange={(v) => setField(b.id, f.name, v)}
                              onRow={(index) =>
                                post({ type: 'theme-preview-slide', id: b.id, index })
                              }
                              value={b[f.name]}
                            />
                          ))
                        ) : (
                          <p className="theme-editor__hint">
                            Полів для зміни тут немає — відкрийте «Усі поля».
                          </p>
                        )}
                        <div className="page-builder__actions">
                          <a
                            className="theme-editor__link"
                            // The form's block row has the id «layout-row-N»: the browser scrolls to it
                            href={`/admin/collections/${target.kind}/${target.id}#layout-row-${i}`}
                            rel="noreferrer"
                            target="_blank"
                          >
                            Усі поля ↗
                          </a>
                          <button
                            className="theme-editor__link"
                            onClick={() => duplicate(i)}
                            type="button"
                          >
                            Дублювати
                          </button>
                          <button
                            className="theme-editor__link page-builder__danger"
                            onClick={() => remove(i)}
                            type="button"
                          >
                            Видалити
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
          )}
          {doc && !layout.length && (
            <p className="page-builder__none">Секцій ще немає — додайте першу.</p>
          )}
          {doc && (
            <button className="page-builder__add" onClick={() => chooseAt()} type="button">
              + Додати секцію{open ? ' після відкритої' : ''}
            </button>
          )}
          {doc && (
            <button
              className="theme-editor__link page-builder__reload"
              onClick={reload}
              type="button"
            >
              Оновити з адмінки (після змін в «Усі поля»)
            </button>
          )}
        </div>

        {choose !== null && (
          <BlockChooser
            catalog={catalog}
            onClose={() => setChoose(null)}
            onPick={add}
            place={
              choose >= layout.length
                ? 'у кінці сторінки'
                : `перед «${titleOf(layout[choose]) || info(layout[choose].blockType)?.label || layout[choose].blockType}»`
            }
          />
        )}
      </div>

      <div className="theme-editor__bar">
        <span
          className="theme-editor__status"
          data-tone={status?.tone ?? (pending ? 'dirty' : undefined)}
        >
          {status?.text ??
            (pending
              ? isPage
                ? 'Чернетка відрізняється від опублікованої'
                : 'Є незбережені зміни'
              : isPage
                ? 'Опубліковано'
                : 'Усе збережено')}
        </span>
        <div>
          <button
            className="theme-editor__btn"
            disabled={!pending || status?.tone === 'busy'}
            onClick={() => void discard()}
            type="button"
          >
            Скасувати зміни
          </button>
          <button
            className="theme-editor__btn theme-editor__btn--main"
            disabled={!pending || status?.tone === 'busy'}
            onClick={() => void publish()}
            type="button"
          >
            {isPage ? 'Опублікувати' : 'Зберегти'}
          </button>
        </div>
      </div>
    </div>
  )
}
