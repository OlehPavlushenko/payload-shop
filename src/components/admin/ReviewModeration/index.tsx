// «Опублікувати» / «Відхилити» on top of a review (a ui field on collections/Reviews): one click sets «Стан» and
// saves the review (the form's own submit, so the hooks recount the product's rating), with the current state as a
// badge and «Повернути на перевірку». Room is kept for the buttons, so the form doesn't move while it saves.
// Client component; @payloadcms/ui useField, useForm, toast; the order panel's styles (op-btn, op-badge).
'use client'

import { toast, useField, useForm } from '@payloadcms/ui'
import React, { useState } from 'react'

import '../ui/controls.scss'

const STATES: Record<string, [string, string]> = {
  pending: ['На перевірці — на сайті ще не видно', 'warn'],
  approved: ['Опубліковано — видно на сторінці товару', 'good'],
  rejected: ['Відхилено — на сайті не показується', 'muted'],
}

export function ReviewModeration() {
  const { value, setValue } = useField<string>({ path: 'status' })
  const { submit } = useForm()
  const [busy, setBusy] = useState('')
  const status = value ?? 'pending'
  const [text, tone] = STATES[status] ?? STATES.pending

  const set = async (next: string, done: string) => {
    setBusy(next)
    setValue(next)
    // Let the field's new value reach the form before it is sent
    await new Promise((r) => setTimeout(r, 0))
    try {
      await submit()
      toast.success(done)
    } finally {
      setBusy('')
    }
  }

  return (
    <div
      className="op-row"
      style={{ alignItems: 'center', marginBottom: 'calc(var(--base) * 1.5)', minHeight: 40 }}
    >
      <span className={`op-badge op-badge--${tone}`}>{text}</span>
      {status !== 'approved' && (
        <button
          className="op-btn op-btn--primary"
          disabled={!!busy}
          onClick={() => set('approved', 'Відгук опубліковано')}
          type="button"
        >
          {busy === 'approved' ? 'Публікуємо…' : 'Опублікувати'}
        </button>
      )}
      {status === 'pending' && (
        <button
          className="op-btn"
          disabled={!!busy}
          onClick={() => set('rejected', 'Відгук відхилено')}
          type="button"
        >
          Відхилити
        </button>
      )}
      {status !== 'pending' && (
        <button
          className="op-btn op-btn--ghost"
          disabled={!!busy}
          onClick={() => set('pending', 'Відгук знову на перевірці')}
          type="button"
        >
          {status === 'approved' ? 'Зняти з сайту' : 'Повернути на перевірку'}
        </button>
      )}
    </div>
  )
}
