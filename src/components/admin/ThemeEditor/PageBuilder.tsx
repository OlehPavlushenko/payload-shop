// «Сторінки» in the theme editor (client, ./Editor's second tab): one page at a time — Головна, the other pages, the
// category landings — as a list of its sections. Drag a row (or ↑ ↓) to reorder, the eye hides a section without
// deleting it (the doc's `hiddenSections`, utilities/visibleSections), «Дублювати» copies it (the usual start of an A/B
// test), «Видалити», a click opens the section's simple fields in place (lib/admin/sections.server blockCatalog: texts,
// numbers, switches, choices) and scrolls the preview to it; «Усі поля» opens the full editor in a new tab;
// «+ Додати секцію» picks a block from pictures. A section of an A/B test is marked «A/B · варіант B» (data.ab).
// Pages have drafts: every change is saved as a draft (REST PATCH ?draft=true, debounced) and the preview — the page
// in Next draft mode (/next/preview) — refreshes in place (components/ThemePreview «refresh»); «Опублікувати» makes it
// live, «Скасувати зміни» puts the published version back. Category landings have no drafts: «Зберегти» saves them
// and the preview shows the result after it. Uses the Payload REST API; styles in ./index.scss (.page-builder).
'use client'

import { useSearchParams } from 'next/navigation'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import type { BlockInfo, QuickField } from '@/lib/admin/sections.server'

export type BuilderTarget = {
  kind: 'pages' | 'categories'
  id: number
  label: string
  path: string
}
/** A section that is a variant of an A/B test (ab-tests.sections): the row says so — a B copy looked like a duplicate */
export type AbMark = { variant: 'a' | 'b'; test: string; live: boolean }
export type BuilderData = {
  targets: BuilderTarget[]
  blocks: { pages: BlockInfo[]; categories: BlockInfo[] }
  secret: string
  ab: Record<string, AbMark>
}

type Block = Record<string, unknown> & { id: string; blockType: string }
type Doc = { layout: Block[]; hidden: string[] }

const newId = () =>
  Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
const snap = (d: Doc | null) => JSON.stringify(d)

/** A copy without the ids of its rows (arrays inside get new ones from Payload), with a new id of its own. */
function copyBlock(b: Block): Block {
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

const TITLE_KEYS = ['blockName', 'heading', 'title', 'label', 'eyebrow', 'text']
function titleOf(b: Record<string, unknown>, depth = 0): string {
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

async function api(url: string, init?: RequestInit) {
  const r = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  })
  const j = await r.json().catch(() => ({}))
  if (!r.ok) {
    const e = j.errors?.[0]
    const fields = (e?.data?.errors ?? []) as { label?: string; message?: string; path?: string }[]
    throw new Error(
      fields.length
        ? `${e.message}: ${fields.map((f) => f.label || f.path).join(', ')}`
        : e?.message || 'Не вдалося зберегти',
    )
  }
  return j
}

function docOf(raw: { layout?: unknown; hiddenSections?: unknown }): Doc {
  const layout = (Array.isArray(raw.layout) ? raw.layout : []) as Block[]
  const ids = new Set(layout.map((b) => b.id))
  const hidden = Array.isArray(raw.hiddenSections)
    ? (raw.hiddenSections as unknown[]).filter(
        (x): x is string => typeof x === 'string' && ids.has(x),
      )
    : []
  return { layout, hidden }
}

function Field({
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
      <span>{f.label}</span>
      {f.type === 'textarea' ? (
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
          inputMode={f.type === 'number' ? 'decimal' : undefined}
          onChange={(e) =>
            onChange(
              f.type === 'number'
                ? e.target.value === ''
                  ? null
                  : Number(e.target.value)
                : e.target.value,
            )
          }
          type={f.type === 'number' ? 'number' : 'text'}
          value={value == null ? '' : String(value)}
        />
      )}
    </label>
  )
}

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
  // ?page=<id> (from a page's edit form) starts on that page
  const want = useSearchParams().get('page')
  const [at, setAt] = useState(() => {
    const i = want ? data.targets.findIndex((t) => t.kind === 'pages' && String(t.id) === want) : -1
    return Math.max(i, 0)
  })
  const target = data.targets[at]
  const catalog = target ? data.blocks[target.kind] : []
  const info = (type: string) => catalog.find((b) => b.slug === type)
  const [docState, setDoc] = useState<Doc | null>(null)
  // Which page the loaded state belongs to (a new choice shows the loading state until its answer comes)
  const [loadedKey, setLoadedKey] = useState('')
  const [reloads, setReloads] = useState(0)
  // Pages: the published version (what «Скасувати зміни» brings back); landings: what was loaded / last saved
  const [base, setBase] = useState<Doc | null>(null)
  const [status, setStatus] = useState<{
    tone: 'ok' | 'error' | 'busy' | 'dirty'
    text: string
  } | null>(null)
  const [open, setOpen] = useState<string | null>(null)
  const [choose, setChoose] = useState(false)
  const [drag, setDrag] = useState<{ from: number; over: number } | null>(null)
  const timer = useRef<number | null>(null)
  const isPage = target?.kind === 'pages'
  const url = target ? `/api/${target.kind}/${target.id}` : ''
  const key = target ? `${target.kind}:${target.id}:${reloads}` : ''
  const doc = loadedKey === key ? docState : null

  // The frame: a page in draft mode; a landing as it is live — once the list is in (the frame's images would
  // otherwise hold up the list's requests for many seconds)
  const ready = !!url && loadedKey === key
  useEffect(() => {
    if (!target || !ready) return
    const path = `${target.path}${target.path.includes('?') ? '&' : '?'}theme-preview=1`
    preview(
      isPage ? `/next/preview?${new URLSearchParams({ path, previewSecret: data.secret })}` : path,
    )
  }, [target, ready, isPage, data.secret, preview])

  useEffect(() => {
    if (!url) return
    let on = true
    ;(async () => {
      try {
        const fresh = docOf(await api(`${url}?depth=0${isPage ? '&draft=true' : ''}`))
        const live = isPage ? docOf(await api(`${url}?depth=0&draft=false`)) : fresh
        if (!on) return
        setDoc(fresh)
        setBase(live)
        setLoadedKey(key)
      } catch (e) {
        if (on) setStatus({ tone: 'error', text: (e as Error).message })
      }
    })()
    return () => {
      on = false
    }
  }, [url, isPage, key])
  const reload = () => {
    setOpen(null)
    setStatus(null)
    setReloads((n) => n + 1)
  }

  // Pages: every change goes to the draft a moment later, then the preview renders it again
  const saveDraft = useCallback(
    async (d: Doc) => {
      setStatus({ tone: 'busy', text: 'Зберігаємо чернетку…' })
      try {
        await api(`${url}?draft=true&depth=0`, {
          method: 'PATCH',
          body: JSON.stringify({ layout: d.layout, hiddenSections: d.hidden }),
        })
        setStatus({ tone: 'dirty', text: 'Чернетку збережено — покупці її ще не бачать' })
        post({ type: 'theme-preview-refresh' })
      } catch (e) {
        setStatus({ tone: 'error', text: (e as Error).message })
      }
    },
    [url, post],
  )
  const change = (next: Doc) => {
    setDoc(next)
    if (!isPage) {
      setStatus({
        tone: 'dirty',
        text: 'Є незбережені зміни — у перегляді вони з’являться після «Зберегти»',
      })
      return
    }
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void saveDraft(next), 700)
  }
  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), [])

  const publish = async () => {
    if (!doc) return
    if (timer.current) window.clearTimeout(timer.current)
    setStatus({ tone: 'busy', text: isPage ? 'Публікуємо…' : 'Зберігаємо…' })
    try {
      await api(`${url}?depth=0`, {
        method: 'PATCH',
        body: JSON.stringify({
          layout: doc.layout,
          hiddenSections: doc.hidden,
          ...(isPage ? { _status: 'published' } : {}),
        }),
      })
      setBase(doc)
      setStatus({
        tone: 'ok',
        text: isPage
          ? 'Опубліковано — покупці вже бачать сторінку'
          : 'Збережено — покупці вже бачать сторінку',
      })
      post({ type: 'theme-preview-refresh' })
    } catch (e) {
      setStatus({ tone: 'error', text: `${(e as Error).message}. Заповніть ці поля в «Усі поля».` })
    }
  }
  const discard = async () => {
    if (!base) return
    if (timer.current) window.clearTimeout(timer.current)
    if (isPage) {
      setStatus({ tone: 'busy', text: 'Повертаємо опубліковану версію…' })
      try {
        await api(`${url}?draft=true&depth=0`, {
          method: 'PATCH',
          body: JSON.stringify({ layout: base.layout, hiddenSections: base.hidden }),
        })
        post({ type: 'theme-preview-refresh' })
      } catch (e) {
        setStatus({ tone: 'error', text: (e as Error).message })
        return
      }
    }
    setDoc(base)
    setStatus(null)
  }

  if (!target) return <p className="page-builder__empty">Немає сторінок із секціями.</p>

  const dirty = snap(doc) !== snap(base)
  const layout = doc?.layout ?? []
  const move = (from: number, to: number) => {
    if (!doc || from === to || to < 0 || to >= layout.length) return
    const next = [...layout]
    const [b] = next.splice(from, 1)
    next.splice(to, 0, b)
    change({ ...doc, layout: next })
  }
  const toggle = (id: string) =>
    doc &&
    change({
      ...doc,
      hidden: doc.hidden.includes(id) ? doc.hidden.filter((x) => x !== id) : [...doc.hidden, id],
    })
  const remove = (i: number) => {
    if (!doc) return
    const b = layout[i]
    if (
      !window.confirm(
        `Видалити секцію «${titleOf(b) || info(b.blockType)?.label || b.blockType}»? Сховати (око) можна без видалення.`,
      )
    )
      return
    change({
      layout: layout.filter((_, k) => k !== i),
      hidden: doc.hidden.filter((x) => x !== b.id),
    })
  }
  const duplicate = (i: number) => {
    if (!doc) return
    const copy = copyBlock(layout[i])
    const next = [...layout]
    next.splice(i + 1, 0, copy)
    change({ ...doc, layout: next })
    setOpen(copy.id)
  }
  const add = (type: string) => {
    if (!doc) return
    const b: Block = { id: newId(), blockType: type }
    // After the opened section, else at the end (before the landing's own footer blocks is the owner's call)
    const i = open ? layout.findIndex((x) => x.id === open) + 1 : layout.length
    const next = [...layout]
    next.splice(i || layout.length, 0, b)
    change({ ...doc, layout: next })
    setChoose(false)
    setOpen(b.id)
  }
  const setField = (id: string, name: string, v: unknown) =>
    doc && change({ ...doc, layout: layout.map((b) => (b.id === id ? { ...b, [name]: v } : b)) })

  return (
    <div className="page-builder">
      <div className="page-builder__top">
        <label className="theme-editor__field">
          <span>Сторінка</span>
          <select
            onChange={(e) => {
              if (
                dirty &&
                !isPage &&
                !window.confirm('Зміни лендингу не збережено. Перейти без збереження?')
              )
                return
              setOpen(null)
              setStatus(null)
              setAt(Number(e.target.value))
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
        <p className="theme-editor__hint">
          Перетягніть, щоб змінити порядок; око — сховати; клік — швидкі поля.
          {isPage ? ' Зміни йдуть у чернетку, покупці побачать їх після «Опублікувати».' : ''}
        </p>
      </div>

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
                      <span>
                        {hidden ? 'Сховано' : title && title !== meta?.label ? title : ' '}
                      </span>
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
                          <Field
                            f={f}
                            key={f.name}
                            onChange={(v) => setField(b.id, f.name, v)}
                            value={b[f.name]}
                          />
                        ))
                      ) : (
                        <p className="theme-editor__hint">
                          Швидких полів немає — фото, списки й тексти секції змінюються в «Усі
                          поля».
                        </p>
                      )}
                      <div className="page-builder__actions">
                        <a
                          className="theme-editor__link"
                          href={`/admin/collections/${target.kind}/${target.id}`}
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
        {doc && (
          <button className="page-builder__add" onClick={() => setChoose(true)} type="button">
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

      {choose && (
        <div aria-label="Нова секція" className="page-builder__chooser" role="dialog">
          <div className="page-builder__chooser-head">
            <b>Нова секція</b>
            <button className="theme-editor__link" onClick={() => setChoose(false)} type="button">
              Закрити
            </button>
          </div>
          <div className="page-builder__grid">
            {catalog.map((c) => (
              <button key={c.slug} onClick={() => add(c.slug)} type="button">
                {/* eslint-disable-next-line @next/next/no-img-element -- small static previews in the admin */}
                <span className="page-builder__pic">
                  {c.image ? <img alt="" src={c.image} /> : null}
                </span>
                <span>{c.label}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="theme-editor__bar">
        <span
          className="theme-editor__status"
          data-tone={status?.tone ?? (dirty ? 'dirty' : undefined)}
        >
          {status?.text ??
            (dirty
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
            disabled={!dirty || status?.tone === 'busy'}
            onClick={() => void discard()}
            type="button"
          >
            Скасувати зміни
          </button>
          <button
            className="theme-editor__btn theme-editor__btn--main"
            disabled={!dirty || status?.tone === 'busy'}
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
