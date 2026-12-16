// The «Зауваження» layer's boxes: Composer (the note box beside the chosen place) and RemarkCard (one remark: text,
// screenshot, replies, a reply box and the status buttons). Uses lib/remarks, ./layerKit.
'use client'

import { X } from 'lucide-react'
import React, { useEffect, useState } from 'react'

import { pinWindow, REMARK_STATUSES, statusLabel, type RemarkDoc } from '@/lib/remarks'
import { cn } from '@/utilities/cn'

import { toneOf, when, windowOpen, type Draft } from './layerKit'

// The note box beside the chosen place (kept inside the window)
export function Composer({
  draft,
  onCancel,
  onSend,
}: {
  draft: Draft
  onCancel: () => void
  onSend: (text: string) => Promise<boolean>
}) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const width = Math.min(340, innerWidth - 16)
  const left = Math.min(Math.max(8, draft.left - width / 2), innerWidth - width - 8)
  const below = draft.top + 24 + 230 < innerHeight
  const top = draft.pin
    ? below
      ? draft.top + 20
      : Math.max(8, draft.top - 250)
    : Math.max(8, innerHeight / 2 - 120)
  const submit = async () => {
    if (!text.trim()) return
    setBusy(true)
    setError('')
    if (!(await onSend(text.trim()))) setError('Не вдалося зберегти. Спробуйте ще раз.')
    setBusy(false)
  }
  return (
    <>
      {draft.pin && (
        <span
          aria-hidden
          className="fixed z-94 size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#d4351c] shadow-[0_2px_8px_rgb(0_0_0/0.35)]"
          style={{ left: draft.left, top: draft.top }}
        />
      )}
      <div
        aria-label="Нове зауваження"
        className="fixed z-95 flex flex-col gap-2 rounded-[14px] border border-neutral-200 bg-white p-3 text-[#1c2a1d] shadow-[0_12px_40px_rgb(0_0_0/0.25)]"
        role="dialog"
        style={{ left, top, width }}
      >
        <p className="truncate text-xs text-neutral-500">
          {draft.pin
            ? draft.label
              ? `Місце: «${draft.label}»`
              : 'Місце позначено'
            : 'Про всю сторінку'}
        </p>
        <textarea
          aria-label="Що не так або що змінити"
          autoFocus
          className="h-24 resize-none rounded-[10px] border border-neutral-300 px-3 py-2 text-base outline-none focus:border-[#1c2a1d] sm:text-sm"
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') onCancel()
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void submit()
          }}
          placeholder="Що не так або що змінити?"
          value={text}
        />
        {error && <p className="text-xs text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button
            className="h-9 rounded-[10px] px-3 text-sm text-neutral-600 hover:bg-neutral-100"
            onClick={onCancel}
            type="button"
          >
            Скасувати
          </button>
          <button
            className="h-9 rounded-[10px] bg-[#1c2a1d] px-4 text-sm font-semibold text-white hover:bg-black disabled:opacity-50"
            disabled={busy || !text.trim()}
            onClick={submit}
            type="button"
          >
            Надіслати
          </button>
        </div>
      </div>
    </>
  )
}

// One remark opened from its pin or the list: the text, where and on what, replies, a reply box and the status
export function RemarkCard({
  guest,
  doc,
  n,
  onClose,
  onPatch,
}: {
  doc: RemarkDoc
  n?: number
  onClose: () => void
  onPatch: (id: number, body: Partial<RemarkDoc>) => Promise<boolean>
  guest?: boolean
}) {
  const [reply, setReply] = useState('')
  const [busy, setBusy] = useState(false)
  // Left in a window that is closed now: say which one to open (checked again every second, like the pins)
  const win = pinWindow(doc.pin)
  const [winOpen, setWinOpen] = useState(true)
  useEffect(() => {
    if (!win) return
    const check = () => setWinOpen(windowOpen(win))
    check()
    const t = window.setInterval(check, 1000)
    return () => window.clearInterval(t)
  }, [win])
  const run = async (body: Partial<RemarkDoc>) => {
    setBusy(true)
    const ok = await onPatch(doc.id, body)
    setBusy(false)
    return ok
  }
  return (
    <div
      aria-label={`Зауваження ${n ?? ''}`}
      className="fixed inset-x-2 top-2 z-76 flex max-h-[46vh] flex-col gap-3 overflow-y-auto rounded-[14px] border border-neutral-200 bg-white p-4 text-[#1c2a1d] shadow-[0_12px_40px_rgb(0_0_0/0.22)] sm:inset-x-auto sm:top-auto sm:right-[360px] sm:bottom-6 sm:max-h-[70vh] sm:w-[340px]"
      role="dialog"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs text-neutral-500">
          №{n} · {doc.authorName} · {when(doc.createdAt)}
          <br />
          {doc.device}
        </p>
        <button
          aria-label="Закрити зауваження"
          className="grid size-7 shrink-0 place-items-center rounded-full hover:bg-neutral-100"
          onClick={onClose}
          type="button"
        >
          <X className="size-4" />
        </button>
      </div>
      <p className="text-sm leading-relaxed whitespace-pre-line">{doc.text}</p>
      {doc.pin?.elementText && (
        <p className="truncate text-xs text-neutral-500">Місце: «{doc.pin.elementText}»</p>
      )}
      {win && !winOpen && (
        <p className="rounded-[10px] bg-amber-50 px-3 py-2 text-xs leading-snug text-amber-900">
          Позначено у вікні «{win}». Відкрийте це вікно на сторінці — рамка з’явиться в ньому.
          {doc.hasShot ? ' Або подивіться знімок нижче.' : ''}
        </p>
      )}
      {!doc.hasShot && !guest && doc.pin && (
        <p className="rounded-[10px] bg-neutral-100 px-3 py-2 text-xs leading-snug text-neutral-600">
          Знімка екрана немає: зауваження залишене до 12 грудня, коли знімків ще не було. Якщо місце
          позначали у відкритому вікні (кошик, спливаюче вікно), рамка на сторінці може стояти не
          там — орієнтуйтеся на текст.
        </p>
      )}
      {doc.hasShot && !guest && (
        <a
          className="block shrink-0 overflow-hidden rounded-[10px] border border-neutral-200"
          href={`/api/remarks/${doc.id}/shot`}
          rel="noopener"
          target="_blank"
          title="Відкрити знімок повністю"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- a private team-only picture, not for the optimizer */}
          <img
            alt="Знімок екрана, яким його бачив автор"
            className="block w-full"
            loading="lazy"
            src={`/api/remarks/${doc.id}/shot`}
          />
        </a>
      )}
      {guest ? (
        <p className="text-xs">
          <span className={cn('rounded-full px-2.5 py-1 font-semibold', toneOf(doc.status))}>
            {statusLabel(doc.status)}
          </span>
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Стан">
          {REMARK_STATUSES.map((s) => (
            <button
              aria-pressed={doc.status === s.value}
              className={cn(
                'rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50',
                doc.status === s.value
                  ? cn(toneOf(s.value), 'border-transparent')
                  : 'border-neutral-300 text-neutral-600 hover:border-neutral-500',
              )}
              disabled={busy}
              key={s.value}
              onClick={() => doc.status !== s.value && run({ status: s.value })}
              type="button"
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
      {!!doc.replies?.length && (
        <ul className="flex flex-col gap-2 border-t border-neutral-200 pt-3">
          {doc.replies.map((r, i) => (
            <li className="text-sm" key={r.id ?? i}>
              <span className="text-xs text-neutral-500">
                {r.authorName} · {when(r.at)}
              </span>
              <p className="leading-snug whitespace-pre-line">{r.text}</p>
            </li>
          ))}
        </ul>
      )}
      {!guest && (
        <form
          className="flex gap-2"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!reply.trim()) return
            if (await run({ replies: [...(doc.replies ?? []), { text: reply.trim() }] }))
              setReply('')
          }}
        >
          <input
            aria-label="Відповідь"
            className="h-9 min-w-0 flex-1 rounded-[10px] border border-neutral-300 px-3 text-base outline-none focus:border-[#1c2a1d] sm:text-sm"
            onChange={(e) => setReply(e.target.value)}
            placeholder="Відповісти…"
            value={reply}
          />
          <button
            className="h-9 rounded-[10px] bg-[#1c2a1d] px-3 text-sm font-semibold text-white disabled:opacity-50"
            disabled={busy || !reply.trim()}
            type="submit"
          >
            Надіслати
          </button>
        </form>
      )}
    </div>
  )
}
