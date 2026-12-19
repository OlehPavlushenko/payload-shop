// The page builder's state: the chosen page and its doc (draft and published), loading it, saving drafts debounced,
// publish / revert / save, reorder, hide, copy, delete and add sections (at a chosen place), the open section and the
// preview address, undo / redo (this page's changes since it was opened; typing in one field is one step; Ctrl+Z,
// Ctrl+Shift+Z / Ctrl+Y outside text fields), and the frame's messages: a section clicked in the preview opens here,
// the open one is outlined there (components/ThemePreview «pick» / «select»).
// Drafts are saved as Payload autosaves (?autosave=true): the page's latest autosave version is updated in place, so
// a builder session is one version, not one per click (the home page hit versions.maxPerDoc 50). «Скасувати зміни»
// (after a confirm) restores the latest published version (REST POST /versions/:id) — the page is published again,
// no new draft. A change that brings the sections back to the published ones (hide → show) drops the server draft the
// same way, by itself, when nothing else in it differs (no stray drafts, the page form stops saying «Змінено»); a draft
// that differs only outside the sections («Усі поля») keeps both buttons on (`pending`). Each restore adds one
// published version (Payload's REST can't delete a version). Uses utilities/api (Payload REST), ./builderKit, ./pageVersions.
'use client'

import { useSearchParams } from 'next/navigation'
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'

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
import { onlySections, restorePublished } from './pageVersions'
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
  // The block chooser is open: where the new section goes (its index in the list)
  const [choose, setChoose] = useState<number | null>(null)
  // Undo / redo: earlier and undone states of this page's sections
  const [past, setPast] = useState<Doc[]>([])
  const [future, setFuture] = useState<Doc[]>([])
  // The last change's kind (one field of one section): typing in it adds one undo step, not one per letter
  const lastEdit = useRef<{ kind: string; at: number } | null>(null)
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
        setPast([])
        setFuture([])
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
  // Apply a state of the sections: show it, then save it as the draft (pages) or mark it unsaved (landings)
  const apply = (next: Doc) => {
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
  // A change by the owner: the state before it becomes an undo step (unless it continues typing in the same field)
  const change = (next: Doc, kind?: string) => {
    const now = Date.now()
    const same = kind && lastEdit.current?.kind === kind && now - lastEdit.current.at < 1500
    if (doc && !same) setPast((p) => [...p.slice(-49), doc])
    setFuture([])
    lastEdit.current = kind ? { kind, at: now } : null
    apply(next)
  }
  const undo = () => {
    const prev = past.at(-1)
    if (!doc || !prev) return
    setPast(past.slice(0, -1))
    setFuture([doc, ...future])
    lastEdit.current = null
    apply(prev)
  }
  const redo = () => {
    const [next, ...rest] = future
    if (!doc || !next) return
    setFuture(rest)
    setPast([...past, doc])
    lastEdit.current = null
    apply(next)
  }
  // Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y — not inside a text field (it has its own undo of the letters)
  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return
    const el = e.target as HTMLElement | null
    if (el?.closest('input, textarea, select, [contenteditable="true"]')) return
    const k = e.key.toLowerCase()
    if (k === 'z' && !e.shiftKey) undo()
    else if ((k === 'z' && e.shiftKey) || k === 'y') redo()
    else return
    e.preventDefault()
  })
  useEffect(() => {
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // The frame: sections become clickable once it is ready; a click there opens the section here
  const onFrame = useEffectEvent((e: MessageEvent) => {
    if (e.origin !== location.origin) return
    const m = e.data as { type?: string; id?: unknown }
    if (m?.type === 'theme-preview-ready') {
      post({ type: 'theme-preview-pick' })
      if (open) post({ type: 'theme-preview-select', id: open })
    } else if (m?.type === 'theme-preview-picked' && typeof m.id === 'string') {
      const id = m.id
      setChoose(null)
      setOpen(id)
      // The row in view once it has opened
      window.requestAnimationFrame(() =>
        document
          .querySelector(`[data-row="${CSS.escape(id)}"]`)
          ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
      )
    }
  })
  useEffect(() => {
    window.addEventListener('message', onFrame)
    return () => window.removeEventListener('message', onFrame)
  }, [])
  // The open section is outlined in the frame (closing it drops the outline)
  useEffect(() => {
    post({ type: 'theme-preview-select', id: open })
  }, [open, post])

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
    setPast([])
    setFuture([])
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
  /** Open the block chooser for a new section at this place (default: after the open one, else at the end) */
  const chooseAt = (i?: number) => {
    const after = open ? layout.findIndex((x) => x.id === open) + 1 : 0
    setChoose(i ?? (after || layout.length))
  }
  const add = (type: string) => {
    if (!doc || choose === null) return
    const b: Block = { id: newId(), blockType: type }
    const next = [...layout]
    next.splice(Math.min(choose, layout.length), 0, b)
    change({ ...doc, layout: next })
    setChoose(null)
    setOpen(b.id)
  }
  const setField = (id: string, name: string, v: unknown) =>
    doc &&
    change(
      { ...doc, layout: layout.map((b) => (b.id === id ? { ...b, [name]: v } : b)) },
      `${id}:${name}`,
    )

  return {
    add,
    at,
    canRedo: future.length > 0,
    canUndo: past.length > 0,
    catalog,
    choose,
    chooseAt,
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
  }
}

type Raw = { layout?: unknown; hiddenSections?: unknown; _status?: string | null }
