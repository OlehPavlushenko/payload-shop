// The page builder's state: the chosen page and its doc (draft and published), loading it, saving drafts debounced,
// publish / revert / save, reorder, hide, copy, delete and add sections, the open section and the preview address.
// Drafts are saved as Payload autosaves (?autosave=true): the page's latest autosave version is updated in place, so
// a builder session is one version, not one per click (the home page hit versions.maxPerDoc 50). «Скасувати зміни»
// (after a confirm) restores the latest published version (REST POST /versions/:id) — the page is published again,
// no new draft. A change that brings the sections back to the published ones (hide → show) drops the server draft the
// same way, by itself, when nothing else in it differs (no stray drafts, the page form stops saying «Змінено»); a draft
// that differs only outside the sections («Усі поля») keeps both buttons on (`pending`). Each restore adds one
// published version (Payload's REST can't delete a version). Uses utilities/api (Payload REST), ./builderKit.
'use client'

import { useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'

import { api } from '@/utilities/api'

import {
  type BuilderData,
  type Block,
  type Doc,
  newId,
  snap,
  copyBlock,
  titleOf,
  SAVE,
  LOAD,
  docOf,
} from './builderKit'
import { askConfirm } from '@/components/admin/ui/askConfirm'

export function usePageBuilder({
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
  // Pages: the server holds a draft newer than the published version (state for the buttons, ref for the timers)
  const [hasDraft, setHasDraft] = useState(false)
  const draftRef = useRef(false)
  const markDraft = (v: boolean) => {
    draftRef.current = v
    setHasDraft(v)
  }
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
        const rawFresh = await api<Raw>(
          `${url}?depth=0${isPage ? '&draft=true' : ''}`,
          undefined,
          LOAD,
        )
        const rawLive = isPage
          ? await api<Raw>(`${url}?depth=0&draft=false`, undefined, LOAD)
          : rawFresh
        if (!on) return
        setDoc(docOf(rawFresh))
        setBase(docOf(rawLive))
        // A draft on top of a published page (a never published page has nothing to go back to)
        const draft = isPage && rawFresh._status === 'draft' && rawLive._status === 'published'
        draftRef.current = draft
        setHasDraft(draft)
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
    async (d: Doc, same: boolean) => {
      // Back to the published sections: no draft needed — drop the one on the server if nothing else differs in it
      if (same && !draftRef.current) {
        setStatus(null)
        return
      }
      if (same && target && (await onlySections(url))) {
        setStatus({ tone: 'busy', text: 'Повертаємо опубліковану версію…' })
        try {
          await restorePublished(target.id)
          draftRef.current = false
          setHasDraft(false)
          setStatus(null)
          post({ type: 'theme-preview-refresh' })
        } catch (e) {
          setStatus({ tone: 'error', text: (e as Error).message })
        }
        return
      }
      setStatus({ tone: 'busy', text: 'Зберігаємо чернетку…' })
      try {
        // autosave: update the latest autosave version instead of adding a version per change
        await api(
          `${url}?draft=true&autosave=true&depth=0`,
          { layout: d.layout, hiddenSections: d.hidden },
          SAVE,
        )
        draftRef.current = true
        setHasDraft(true)
        setStatus({ tone: 'dirty', text: 'Чернетку збережено — покупці її ще не бачать' })
        post({ type: 'theme-preview-refresh' })
      } catch (e) {
        setStatus({ tone: 'error', text: (e as Error).message })
      }
    },
    [url, post, target],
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
    const same = snap(next) === snap(base)
    timer.current = window.setTimeout(() => void saveDraft(next, same), 700)
  }
  useEffect(() => () => void (timer.current && window.clearTimeout(timer.current)), [])

  const publish = async () => {
    if (!doc) return
    if (timer.current) window.clearTimeout(timer.current)
    setStatus({ tone: 'busy', text: isPage ? 'Публікуємо…' : 'Зберігаємо…' })
    try {
      await api(
        `${url}?depth=0`,
        {
          layout: doc.layout,
          hiddenSections: doc.hidden,
          ...(isPage ? { _status: 'published' } : {}),
        },
        SAVE,
      )
      setBase(doc)
      markDraft(false)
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
    if (!base || !target) return
    if (
      !(await askConfirm({
        title: 'Скасувати зміни?',
        text: isPage
          ? 'Повернеться опублікована сторінка — і зміни, зроблені в «Усі поля», теж.'
          : 'Незбережені зміни лендингу пропадуть.',
        ok: 'Скасувати зміни',
        cancel: 'Лишити',
        danger: true,
      }))
    )
      return
    if (timer.current) window.clearTimeout(timer.current)
    if (isPage) {
      setStatus({ tone: 'busy', text: 'Повертаємо опубліковану версію…' })
      try {
        await restorePublished(target.id)
        markDraft(false)
        post({ type: 'theme-preview-refresh' })
      } catch (e) {
        setStatus({ tone: 'error', text: (e as Error).message })
        return
      }
    }
    setDoc(base)
    setStatus(null)
  }

  const dirty = snap(doc) !== snap(base)
  // Something to publish or cancel: changed sections, or a server draft (e.g. edits in «Усі поля»)
  const pending = dirty || (isPage && hasDraft)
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
  const remove = async (i: number) => {
    if (!doc) return
    const b = layout[i]
    if (
      !(await askConfirm({
        title: `Видалити секцію «${titleOf(b) || info(b.blockType)?.label || b.blockType}»?`,
        text: 'Сховати (око) можна без видалення.',
        ok: 'Видалити',
        danger: true,
      }))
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

  return {
    add,
    at,
    catalog,
    choose,
    dirty,
    discard,
    doc,
    drag,
    duplicate,
    info,
    isPage,
    layout,
    move,
    open,
    pending,
    publish,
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
  }
}

type Raw = { layout?: unknown; hiddenSections?: unknown; _status?: string | null }

/** Keys sorted at every level, so two copies of a doc compare by content */
const stable = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(stable)
    : v && typeof v === 'object'
      ? Object.fromEntries(
          Object.keys(v)
            .sort()
            .map((k) => [k, stable((v as Record<string, unknown>)[k])]),
        )
      : v

const SECTIONS_AND_META = new Set(['layout', 'hiddenSections', 'updatedAt', 'createdAt', '_status'])

/** Whether the page's draft differs from its published version only in the sections (layout, hidden ones) */
async function onlySections(url: string) {
  try {
    const [draft, live] = await Promise.all(
      ['true', 'false'].map((d) =>
        api<Record<string, unknown>>(`${url}?depth=0&draft=${d}`, undefined, LOAD),
      ),
    )
    const rest = (d: Record<string, unknown>) =>
      JSON.stringify(
        stable(Object.fromEntries(Object.entries(d).filter(([k]) => !SECTIONS_AND_META.has(k)))),
      )
    return rest(draft) === rest(live)
  } catch {
    return false
  }
}

/**
 * The page back to its latest published version: Payload's restore of that version (the page is published again and
 * the draft is gone). A page never published has nothing to go back to: the message says so.
 */
async function restorePublished(id: number) {
  const q = new URLSearchParams({
    'where[parent][equals]': String(id),
    'where[version._status][equals]': 'published',
    sort: '-updatedAt',
    limit: '1',
    depth: '0',
  })
  const { docs } = await api<{ docs: { id: number | string }[] }>(
    `/api/pages/versions?${q}`,
    undefined,
    LOAD,
  )
  if (!docs[0]) throw new Error('Сторінку ще не публікували — немає до чого повертатися')
  await api(`/api/pages/versions/${docs[0].id}?depth=0`, undefined, {
    method: 'POST',
    fallback: 'Не вдалося повернути опубліковану версію',
  })
}
