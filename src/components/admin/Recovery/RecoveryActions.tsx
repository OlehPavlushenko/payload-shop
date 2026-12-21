// The actions on one «Незавершені» row (client), like the BioHarmony dashboard's Contact window:
// - «Подзвонити» opens a window (native <dialog>: focus stays inside, Esc closes, the row never moves): the
//   number with a QR code the manager's phone scans to dial (a tel: button on touch screens), Viber / Telegram /
//   WhatsApp, a ready message with the buyer's link (copy, or send by email), then «Як пройшла розмова?» — no
//   answer, call later (in an hour / 3 hours / tomorrow 10:00 / a time: the row moves to «Заплановані»), agreed,
//   declined (why) + a comment; earlier calls listed (lib/checkout/contactLog; POST /api/checkout-drafts/:id/handle
//   { contact } or /api/orders/:id/manage recoveryContact);
// - «Посилання» copies the buyer's link; «Опрацьовано» closes the row at once (toast with «Повернути»);
//   «Повернути в роботу» on handled rows.
// Buttons keep their width whatever their state. The call window is ./ContactDialog. Uses @payloadcms/ui toast,
// next/navigation.
'use client'

import { toast } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useRef, useState } from 'react'

import { ContactDialog, post, type Props } from './ContactDialog'

export function RecoveryActions(p: Props) {
  const router = useRouter()
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)

  const copy = (text: string, what: string) =>
    navigator.clipboard.writeText(text).then(
      () => toast.success(`${what} скопійовано`),
      () => toast.error('Не вдалося скопіювати'),
    )

  async function mark(reopen = false) {
    setBusy(true)
    const d = await post(
      p.kind,
      p.docId,
      p.kind === 'draft' ? { outcome: 'other', reopen } : { action: 'recoveryHandled', reopen },
    )
    setBusy(false)
    if (!d.ok) return toast.error(d.message || 'Не вдалося')
    if (!reopen) toast.success(`${p.name || 'Покупця'} опрацьовано`)
    router.refresh()
  }

  if (!p.open) {
    return (
      <div className="recovery__actions">
        <button
          className="op-btn op-btn--ghost"
          disabled={busy}
          onClick={() => mark(true)}
          type="button"
        >
          Повернути в роботу
        </button>
      </div>
    )
  }

  return (
    <div className="recovery__actions">
      <button
        className="op-btn op-btn--primary"
        onClick={() => dialog.current?.showModal()}
        type="button"
      >
        {p.phone ? 'Подзвонити' : 'Написати'}
      </button>
      {p.link && (
        <button
          className="op-btn op-btn--ghost"
          onClick={() => copy(p.link, 'Посилання')}
          title="Скопіювати посилання, за яким клієнт продовжить"
          type="button"
        >
          Посилання
        </button>
      )}
      <button
        className="op-btn op-btn--ghost"
        disabled={busy}
        onClick={() => mark()}
        title="Закрити без дзвінка"
        type="button"
      >
        ✓ Опрацьовано
      </button>
      <ContactDialog {...p} copy={copy} dialog={dialog} onSaved={() => router.refresh()} />
    </div>
  )
}
