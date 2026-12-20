// The page builder's state: the chosen page or landing and its sections (draft and live), loading it, saving drafts
// debounced, publish / revert, reorder, hide, copy, delete and add sections (at a chosen place; a new block or a copy
// of a section from another page), the open section and the preview address, undo / redo (this page's changes since
// it was opened; typing in one field is one step; Ctrl+Z, Ctrl+Shift+Z / Ctrl+Y outside text fields), and the
// frame's messages: a section clicked in the preview opens here, the open one is outlined there
// (components/ThemePreview «pick» / «select»).
// Pages and landings save the same way (./builderSave): every change goes to an unpublished draft a moment later and
// the preview (Next draft mode) shows it; «Опублікувати» makes it live; «Скасувати зміни» (after a confirm) drops it.
// A change that brings the sections back to the live ones drops the draft by itself when nothing else differs in it
// (no stray drafts; a page draft that differs only outside the sections — «Усі поля» — keeps both buttons on).
// Uses ./builderKit, ./builderSave, ./useBuilderEvents (keys and the frame's messages), ui/askConfirm.
'use client'

import { useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'

import {
  type BuilderData,
  type BuilderTarget,
  type Block,
  type Doc,
  newId,
  oneChanged,
  snap,
  copyBlock,
  titleOf,
} from './builderKit'
import {
  dropDraft,
  loadTarget,
  publishDoc,
  saveDraft as storeDraft,
  sectionFrom,
} from './builderSave'
import { askConfirm } from '@/components/admin/ui/askConfirm'

import { useBuilderEvents } from './useBuilderEvents'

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
  // The live sections (what «Скасувати зміни» brings back)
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
  // Draft saves run one after another; the next one waits in `queued` until its timer (or a flush) starts it.
  // `gen` changes with the page: an answer that comes after the switch leaves the new page's state alone
  const saving = useRef<Promise<void>>(Promise.resolve())
  const queued = useRef<(() => Promise<void>) | null>(null)
  const gen = useRef(0)
  // The server holds a draft newer than the live page (state for the buttons, ref for the timers)
  const [hasDraft, setHasDraft] = useState(false)
  const draftRef = useRef(false)
  // What the preview shows now (the last state it rendered): a draft that changes one section of it re-renders
  // only that section there (oneChanged → «section»), anything else the whole page («refresh»)
  const shown = useRef<Doc | null>(null)
  const markDraft = (v: boolean) => {
    draftRef.current = v
    setHasDraft(v)
  }
  const isPage = target?.kind === 'pages'
  const key = target ? `${target.kind}:${target.id}:${reloads}` : ''
  const doc = loadedKey === key ? docState : null

  // The frame: the page or landing in draft mode — once the list is in (the frame's images would otherwise hold up
  // the list's requests for many seconds)
  const ready = !!target && loadedKey === key
  useEffect(() => {
    if (!target || !ready) return
    const path = `${target.path}${target.path.includes('?') ? '&' : '?'}theme-preview=1`
    preview(`/next/preview?${new URLSearchParams({ path, previewSecret: data.secret })}`)
  }, [target, ready, data.secret, preview])

  useEffect(() => {
    if (!target) return
    let on = true
    void (async () => {
      try {
        // The previous page's last draft save first (coming back to it reads what was saved)
        await saving.current
        const got = await loadTarget(target)
        if (!on) return
        setDoc(got.doc)
        setBase(got.base)
        shown.current = got.doc
        setPast([])
        setFuture([])
        draftRef.current = got.hasDraft
        setHasDraft(got.hasDraft)
        setLoadedKey(key)
        if (got.stale)
          setStatus({
            tone: 'error',
            text: 'Лендинг змінили в «Усі поля» після цієї чернетки: «Опублікувати» поверне секції чернетки, «Скасувати зміни» — візьме нові.',
          })
      } catch (e) {
        if (on) setStatus({ tone: 'error', text: (e as Error).message })
      }
    })()
    return () => {
      on = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `key` names the target and the reload
  }, [key])
  /** Start the waiting draft save now; resolves when every save so far is done */
  const flush = () => {
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = null
    const job = queued.current
    queued.current = null
    if (job) void job()
    return saving.current
  }
  /** Another page (or the same one again): its own state from now on */
  const leave = () => {
    void flush()
    gen.current += 1
    setOpen(null)
    setStatus(null)
  }
  const switchTo = (i: number) => {
    leave()
    setAt(i)
  }
  const reload = () => {
    leave()
    setReloads((n) => n + 1)
  }

  // Every change goes to the draft a moment later, then the preview renders it again. `t` / `b`: the page and its
  // live sections when the change was made (the save still goes there after a switch)
  const saveDraft = (t: BuilderTarget, d: Doc, b: Doc | null, same: boolean) => {
    // The page this change belongs to, as it is now (the save itself may start after a switch)
    const g = gen.current
    const here = () => g === gen.current
    const run = async () => {
      // Back to the live sections: no draft needed — drop the one on the server if nothing else differs in it
      if (same && (!here() || !draftRef.current)) {
        if (here()) setStatus(null)
        return
      }
      if (same) {
        setStatus({ tone: 'busy', text: 'Повертаємо опубліковану версію…' })
        try {
          if (await dropDraft(t, true)) {
            if (!here()) return
            markDraft(false)
            setStatus(null)
            shown.current = b
            post({ type: 'theme-preview-refresh' })
            return
          }
        } catch (e) {
          if (here()) setStatus({ tone: 'error', text: (e as Error).message })
          return
        }
      }
      if (here()) setStatus({ tone: 'busy', text: 'Зберігаємо чернетку…' })
      try {
        await storeDraft(t, d, b)
        if (!here()) return
        markDraft(true)
        setStatus({ tone: 'dirty', text: 'Чернетку збережено — покупці її ще не бачать' })
        const one = t.kind === 'pages' ? oneChanged(shown.current, d) : null
        shown.current = d
        post(
          one
            ? { type: 'theme-preview-section', page: t.id, id: one }
            : { type: 'theme-preview-refresh' },
        )
      } catch (e) {
        if (here()) setStatus({ tone: 'error', text: (e as Error).message })
      }
    }
    saving.current = saving.current.then(run, run)
    return saving.current
  }
  // Apply a state of the sections: show it, then save it as the draft
  const apply = (next: Doc) => {
    setDoc(next)
    if (!target) return
    const t = target
    const b = base
    const same = snap(next) === snap(b)
    queued.current = () => saveDraft(t, next, b, same)
    if (timer.current) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void flush(), 700)
  }
  // Leaving the builder: the waiting save goes now
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current)
      void queued.current?.()
    },
    [],
  )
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
  // Ctrl+Z / Ctrl+Shift+Z, the frame's «ready» / «picked», the open section outlined there
  useBuilderEvents({ undo, redo, open, setOpen, setChoose, post })

  const publish = async () => {
    if (!doc || !target) return
    setStatus({ tone: 'busy', text: 'Публікуємо…' })
    try {
      // The draft saves still on their way land first (a late one would come back as a draft after this)
      await flush()
      await publishDoc(target, doc)
      setBase(doc)
      markDraft(false)
      shown.current = doc
      setStatus({ tone: 'ok', text: 'Опубліковано — покупці вже бачать сторінку' })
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
          : 'Повернеться опублікований лендинг.',
        ok: 'Скасувати зміни',
        cancel: 'Лишити',
        danger: true,
      }))
    )
      return
    setStatus({ tone: 'busy', text: 'Повертаємо опубліковану версію…' })
    try {
      await flush()
      await dropDraft(target)
      markDraft(false)
      shown.current = base
      post({ type: 'theme-preview-refresh' })
    } catch (e) {
      setStatus({ tone: 'error', text: (e as Error).message })
      return
    }
    setDoc(base)
    setPast([])
    setFuture([])
    setStatus(null)
  }

  const dirty = snap(doc) !== snap(base)
  // Something to publish or cancel: changed sections, or a server draft (e.g. edits in «Усі поля»)
  const pending = dirty || hasDraft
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
  /** A copy of a section of another page or landing at the chosen place (its texts, photos, products along) */
  const take = async (from: BuilderTarget, id: string) => {
    if (!doc || choose === null) return
    const at = choose
    setStatus({ tone: 'busy', text: 'Копіюємо секцію…' })
    try {
      const b = await sectionFrom(from, id)
      if (!b) throw new Error('Цієї секції там уже немає')
      const copy = copyBlock(b)
      const next = [...layout]
      next.splice(Math.min(at, layout.length), 0, copy)
      change({ ...doc, layout: next })
      setChoose(null)
      setOpen(copy.id)
    } catch (e) {
      setStatus({ tone: 'error', text: (e as Error).message })
    }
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
    switchTo,
    setChoose,
    setDrag,
    setField,
    setOpen,
    setStatus,
    status,
    take,
    target,
    toggle,
    undo,
  }
}
