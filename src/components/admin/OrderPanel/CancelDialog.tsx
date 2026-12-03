// «Скасувати замовлення» in the order panel: the reason (chips), a comment for the manager's note and what happens
// (goods back to stock, the Telegram message); an order paid by card is sent to the refund first. A native <dialog>
// opened by the panel through its ref. Uses lib/checkout/options CANCEL_REASONS and ./shared Label.
'use client'

import React, { useState } from 'react'

import { CANCEL_REASONS } from '@/lib/checkout/options'

import { Label } from './shared'

type Props = {
  dialog: React.RefObject<HTMLDialogElement | null>
  busy: boolean
  onCancel: (reason: string, comment: string) => void
  onRefund: () => void
  paidByCard: boolean
}

export function CancelDialog({ dialog, busy, onCancel, onRefund, paidByCard }: Props) {
  const [reason, setReason] = useState('')
  const [comment, setComment] = useState('')
  const close = () => dialog.current?.close()
  return (
    <dialog aria-label="Скасувати замовлення" className="op-dialog" onClick={(e) => e.target === e.currentTarget && close()} ref={dialog}>
      <div className="op-dialog__box">
        <header className="op-dialog__head">
          <h2>Скасувати замовлення?</h2>
          <button aria-label="Закрити" className="op-dialog__x" onClick={close} type="button">
            ×
          </button>
        </header>
        <div>
          <span className="op-dialog__hint">Причина</span>
          <div aria-label="Причина скасування" className="op-row" role="group">
            {CANCEL_REASONS.map((r) => (
              <button aria-pressed={reason === r.value} className={`op-chip${reason === r.value ? ' is-on' : ''}`} key={r.value} onClick={() => setReason(r.value)} type="button">
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <input aria-label="Коментар" className="op-input op-input--wide" onChange={(e) => setComment(e.target.value)} placeholder="Коментар (піде в нотатку менеджера)" value={comment} />
        {paidByCard ? (
          <p className="op-note op-note--warn">
            Замовлення вже оплачене карткою. Спочатку поверніть кошти — повернення запише суму, відправить її через WayForPay і видасть чек повернення.
          </p>
        ) : (
          <p className="op-note">Товари повернуться на склад. Покупець, підписаний на статус у Telegram, отримає повідомлення про скасування.</p>
        )}
        <div className="op-row op-dialog__foot">
          <button className="op-btn op-btn--ghost" onClick={close} type="button">
            Не скасовувати
          </button>
          {paidByCard ? (
            <button className="op-btn op-btn--danger" onClick={onRefund} type="button">
              Спочатку повернути кошти
            </button>
          ) : (
            <button className="op-btn op-btn--danger" disabled={busy || !reason} onClick={() => onCancel(reason, comment)} type="button">
              <Label busy={busy} idle="Скасувати замовлення" working="Скасовуємо…" />
            </button>
          )}
        </div>
      </div>
    </dialog>
  )
}
