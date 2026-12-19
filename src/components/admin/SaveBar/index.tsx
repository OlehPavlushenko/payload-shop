'use client'
// One save bar for every edit form (plugins/saveBar puts it before each collection's and global's document controls):
// as soon as a field changes, a bar pinned to the bottom of the screen says «Незбережені зміни» with «Скасувати»
// (asks first, then reloads the saved document quietly — ui/useLeaveQuietly) and the form's own main buttons under
// the same labels («Зберегти», «Зберегти чернетку», «Опублікувати зміни»…): a click presses Payload's real button in
// the header (#action-save / #action-save-draft), so drafts, validation, our ProductPublish and Ctrl+S work as before.
// While saving the buttons wait; after an error the form stays changed, so the bar and the typed values stay. Not in a
// drawer (a document opened over another) and hidden while a drawer or dialog is open over the form. Rendered into document.body: the header is sticky with a transform, which
// would pin a fixed bar to it. Styles: ./index.scss; <html class="has-save-bar"> keeps the page's end above the bar.
// Client component: @payloadcms/ui useEditDepth, useFormModified, useFormProcessing, useModal.
import { useEditDepth, useFormModified, useFormProcessing, useModal } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'

import { askConfirm } from '@/components/admin/ui/askConfirm'
import { useLeaveQuietly } from '@/components/admin/ui/useLeaveQuietly'

import './index.scss'

type Action = { id: 'action-save' | 'action-save-draft'; label: string }

/** The header's save buttons as they read now (a product's «Опублікувати зміни», a page's «Зберегти чернетку»…) */
const headerActions = (): Action[] =>
  (['action-save-draft', 'action-save'] as const).flatMap((id) => {
    const button = document.querySelector<HTMLButtonElement>(`.doc-controls #${id}`)
    const label = button?.textContent?.trim()
    return button && label ? [{ id, label }] : []
  })

export function SaveBar() {
  const modified = useFormModified()
  const processing = useFormProcessing()
  const depth = useEditDepth()
  const { modalState } = useModal()
  const leaveQuietly = useLeaveQuietly()
  const [actions, setActions] = useState<Action[]>([])
  // a drawer over the form (a relation's «+», a folder move) has its own buttons: the bar would save the form under it
  const overlay = Object.values(modalState).some((m) => m.isOpen)
  const shown = modified && depth <= 1 && !overlay

  // The labels follow the header (a draft that becomes «Опублікувати зміни» after its first change)
  useEffect(() => {
    if (!shown) return
    const read = () => setActions(headerActions())
    read()
    const controls = document.querySelector('.doc-controls')
    if (!controls) return
    const watch = new MutationObserver(read)
    watch.observe(controls, { subtree: true, childList: true, characterData: true })
    return () => watch.disconnect()
  }, [shown])

  useEffect(() => {
    document.documentElement.classList.toggle('has-save-bar', shown)
    return () => document.documentElement.classList.remove('has-save-bar')
  }, [shown])

  if (!shown) return null

  const discard = async () => {
    const ok = await askConfirm({
      title: 'Скасувати зміни?',
      text: 'Поля повернуться до збереженого вигляду.',
      ok: 'Скасувати зміни',
      cancel: 'Лишити',
      danger: true,
    })
    if (ok) leaveQuietly()
  }

  return createPortal(
    <div aria-label="Незбережені зміни" className="save-bar" role="region">
      <span className="save-bar__text">{processing ? 'Зберігаємо…' : 'Незбережені зміни'}</span>
      <div className="save-bar__actions">
        <button
          className="op-btn op-btn--ghost"
          disabled={processing}
          onClick={() => void discard()}
          type="button"
        >
          Скасувати
        </button>
        {actions.map((a, i) => (
          <button
            className={`op-btn ${i === actions.length - 1 ? 'op-btn--primary' : 'op-btn--ghost'}`}
            disabled={processing}
            key={a.id}
            onClick={() =>
              document.querySelector<HTMLButtonElement>(`.doc-controls #${a.id}`)?.click()
            }
            type="button"
          >
            {a.label}
          </button>
        ))}
      </div>
    </div>,
    document.body,
  )
}
