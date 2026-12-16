// The page builder's state: the chosen page and its doc (draft and published), loading it, saving drafts debounced,
// publish / revert / save, reorder, hide, copy, delete and add sections, the open section and the preview address.
// Uses utilities/api (Payload REST), ./builderKit.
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
        const fresh = docOf(
          await api(`${url}?depth=0${isPage ? '&draft=true' : ''}`, undefined, LOAD),
        )
        const live = isPage
          ? docOf(await api(`${url}?depth=0&draft=false`, undefined, LOAD))
          : fresh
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
        await api(`${url}?draft=true&depth=0`, { layout: d.layout, hiddenSections: d.hidden }, SAVE)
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
        await api(
          `${url}?draft=true&depth=0`,
          { layout: base.layout, hiddenSections: base.hidden },
          SAVE,
        )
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
