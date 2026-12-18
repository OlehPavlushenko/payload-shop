// «✨ ШІ» helpers in the edit forms (UI fields), so Google's AI answers have short, factual text to quote:
// - AiFaqButton (products «Питання», categories «Варто знати»): Claude suggests 6 questions with answers from the
//   saved page's data; they are added as rows below for a person to read, fix and save.
// - AiIntroButton (categories, above «Короткий опис»): a 2–3 sentence answer-style intro put into that field.
// - AiArticle (blog posts): «Тема / питання читача» → Claude writes this post as a draft (answer first, sections,
//   links to the shop's products), then the page reloads with it.
// - AiDescription (products, above «Опис»): Claude writes the description from the saved card's facts into the
//   product's draft, then the page reloads with it (the site changes only on «Опублікувати»).
// - AiReviewReply (reviews, above «Відповідь магазину»): a draft reply put into that field for a person to read.
// Talks to /api/globals/ai-settings/faq | intro | article | description | review-reply (globals/AiSettings → lib/ai/writers.server). Uses
// Greyed out with the reason when the AI can't work now (GET …/status). Hidden for read-only staff (a manager can't save the text). @payloadcms/ui (useDocumentInfo, useForm, useField, toast) and the shared admin controls (ui/controls.scss).
'use client'

import {
  toast,
  useDocumentInfo,
  useField,
  useForm,
  useFormFields,
  useFormModified,
} from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

import '../ui/controls.scss'
import './index.scss'
import { api } from '@/utilities/api'
import { askConfirm } from '@/components/admin/ui/askConfirm'
import { useLeaveQuietly } from '@/components/admin/ui/useLeaveQuietly'

const call = <T,>(path: string, data: object) => api<T>(`/api/globals/ai-settings/${path}`, data)

// Why the buttons can't work now (ШІ off, no key, test copy, the month's limit) — asked once per page
let statusOnce: Promise<string | null> | null = null
function useAiBlocked(): string | null {
  const [blocked, setBlocked] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    statusOnce ??= fetch('/api/globals/ai-settings/status', { credentials: 'include' })
      .then((r) => r.json())
      .then((d: { blocked?: string | null }) => d.blocked ?? null)
      .catch(() => null)
    void statusOnce.then((b) => live && setBlocked(b))
    return () => {
      live = false
    }
  }, [])
  return blocked
}

function Busy({ busy, idle, working }: { busy: boolean; idle: string; working: string }) {
  return (
    <span className="op-swap">
      <span style={{ visibility: busy ? 'hidden' : 'visible' }}>{idle}</span>
      <span style={{ visibility: busy ? 'visible' : 'hidden' }}>{working}</span>
    </span>
  )
}

export const AiFaqButton: React.FC<{ path?: string }> = ({ path }) => {
  const { id, collectionSlug, docPermissions } = useDocumentInfo()
  const { addFieldRow } = useForm()
  const [busy, setBusy] = useState(false)
  // The array sits next to this UI field: «…aiFaq» → «…faq»
  const arrayPath = (path ?? 'aiFaq').replace(/aiFaq$/, 'faq')
  const blocked = useAiBlocked()

  async function run() {
    setBusy(true)
    try {
      const { items } = await call<{ items: { question: string; answer: string }[] }>('faq', {
        collection: collectionSlug,
        id,
      })
      for (const it of items) {
        addFieldRow({
          path: arrayPath,
          schemaPath: arrayPath,
          subFieldState: {
            question: { initialValue: it.question, value: it.question, valid: true },
            answer: { initialValue: it.answer, value: it.answer, valid: true },
          },
        })
      }
      toast.success(
        `Додано ${items.length} питань у кінець списку — перечитайте, виправте й збережіть`,
      )
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  // Read-only staff (a manager) can't save what Claude writes: no button
  if (!docPermissions?.update) return null
  return (
    <div className={`ai-writer ai-writer--faq ai-writer--${collectionSlug}`}>
      <button className="op-btn" disabled={busy || !id || !!blocked} onClick={run} type="button">
        <Busy busy={busy} idle="✨ Запропонувати питання (ШІ)" working="Claude пише питання…" />
      </button>
      <p className="op-muted">
        {blocked
          ? blocked
          : id
            ? `Питання й відповіді з даних збереженої ${collectionSlug === 'categories' ? 'категорії' : 'картки товару'} — такі блоки Google бере у відповіді ШІ.`
            : 'Спершу збережіть сторінку.'}
      </p>
    </div>
  )
}

export const AiIntroButton: React.FC = () => {
  const { id, docPermissions } = useDocumentInfo()
  const { setValue } = useField<string>({ path: 'description' })
  const [busy, setBusy] = useState(false)
  const blocked = useAiBlocked()

  async function run() {
    setBusy(true)
    try {
      const { text } = await call<{ text: string }>('intro', { id })
      setValue(text)
      toast.success('Короткий опис написано — перечитайте й збережіть')
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!docPermissions?.update) return null
  return (
    <div className="ai-writer">
      <button className="op-btn" disabled={busy || !id || !!blocked} onClick={run} type="button">
        <Busy busy={busy} idle="✨ Написати короткий опис (ШІ)" working="Claude пише…" />
      </button>
      <p className="op-muted">
        {blocked ?? '2–3 речення: що це за розділ і як вибрати — готова відповідь для Google.'}
      </p>
    </div>
  )
}

export const AiArticle: React.FC = () => {
  const { id, docPermissions } = useDocumentInfo()
  const [topic, setTopic] = useState('')
  const [busy, setBusy] = useState(false)
  const blocked = useAiBlocked()
  const reload = useLeaveQuietly()

  async function run() {
    setBusy(true)
    try {
      await call<{ title: string }>('article', { id, topic })
      toast.success('Чернетку написано — відкриваємо')
      reload()
    } catch (e) {
      toast.error((e as Error).message)
      setBusy(false)
    }
  }

  if (!docPermissions?.update) return null
  return (
    <div className="ai-writer ai-writer--article op-card">
      <h3>✨ Чернетка статті з ШІ</h3>
      <p className="op-muted">
        Напишіть питання, яке люди шукають у Google («Як приймати NMN?», «Чим відрізняється колаген
        1 і 3 типу?»). Claude напише відповідь-статтю з посиланнями на ваші товари й збереже її
        чернеткою; текст і SEO-поля замінюються. Перечитайте перед публікацією.
      </p>
      {blocked && <p className="op-muted">{blocked}</p>}
      <div className="op-row">
        <input
          className="op-input ai-writer__topic"
          disabled={busy}
          maxLength={300}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Тема або питання читача"
          value={topic}
        />
        <button
          className="op-btn op-btn--primary"
          disabled={busy || !id || !!blocked || topic.trim().length < 5}
          onClick={run}
          type="button"
        >
          <Busy busy={busy} idle="Написати чернетку" working="Пишемо (до хвилини)…" />
        </button>
      </div>
    </div>
  )
}

type Lexical = { root?: { children?: { children?: { text?: string }[] }[] } }

export const AiDescription: React.FC = () => {
  const { id, docPermissions } = useDocumentInfo()
  const modified = useFormModified()
  const [busy, setBusy] = useState(false)
  const reload = useLeaveQuietly()
  const blocked = useAiBlocked()
  // A typed description is replaced: ask first
  const written = useFormFields(([f]) =>
    (f.description?.value as Lexical | undefined)?.root?.children?.some((p) =>
      p.children?.some((t) => (t.text ?? '').trim()),
    ),
  )

  async function run() {
    if (
      modified &&
      !(await askConfirm({
        title: 'Писати опис зараз?',
        text: 'Є незбережені зміни — вони пропадуть. Краще спершу збережіть товар.',
        ok: 'Писати',
        danger: true,
      }))
    )
      return
    if (
      !modified &&
      written &&
      !(await askConfirm({
        title: 'Замінити опис?',
        text: 'ШІ напише новий опис замість поточного. Старий можна буде повернути в «Історії змін».',
        ok: 'Замінити',
      }))
    )
      return
    setBusy(true)
    try {
      await call('description', { id })
      toast.success('Опис написано в чернетку — відкриваємо')
      reload()
    } catch (e) {
      toast.error((e as Error).message)
      setBusy(false)
    }
  }

  if (!docPermissions?.update) return null
  return (
    <div className="ai-writer">
      <button className="op-btn" disabled={busy || !id || !!blocked} onClick={run} type="button">
        <Busy busy={busy} idle="✨ Написати опис (ШІ)" working="Claude пише опис…" />
      </button>
      <p className="op-muted">
        {blocked
          ? blocked
          : id
            ? 'Пише з того, що вже є в картці: склад, як приймати, характеристики. Старий опис заміниться, на сайті — після «Опублікувати».'
            : 'Спершу збережіть товар.'}
      </p>
    </div>
  )
}

export const AiReviewReply: React.FC = () => {
  const { id, docPermissions } = useDocumentInfo()
  const { value, setValue } = useField<string>({ path: 'reply' })
  const [busy, setBusy] = useState(false)
  const blocked = useAiBlocked()

  async function run() {
    if (
      value?.trim() &&
      !(await askConfirm({
        title: 'Замінити відповідь?',
        text: 'Теперішню відповідь замінить чернетка від ШІ.',
        ok: 'Замінити',
      }))
    )
      return
    setBusy(true)
    try {
      const { text } = await call<{ text: string }>('review-reply', { id })
      setValue(text)
      toast.success('Чернетку відповіді вставлено — перечитайте й збережіть')
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (!docPermissions?.update) return null
  return (
    <div className="ai-writer">
      <button className="op-btn" disabled={busy || !id || !!blocked} onClick={run} type="button">
        <Busy busy={busy} idle="✨ Чернетка відповіді (ШІ)" working="Claude пише…" />
      </button>
      <p className="op-muted">
        {blocked ??
          'За оцінкою й текстом відгуку та даними товару. Знижок і повернень ШІ не обіцяє — це вирішуєте ви.'}
      </p>
    </div>
  )
}
