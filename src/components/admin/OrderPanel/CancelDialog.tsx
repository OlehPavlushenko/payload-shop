// «Скасувати замовлення» in the order panel: the reason (chips), a comment for the manager's note and what happens
// (goods back to stock, the Telegram message); a paid order is sent to the refund first, a parcel on its way can be
// cancelled only as «Не забрав посилку», a card prepayment is flagged to return (lib/checkout/stageRules cancelBlock).
// A native <dialog> opened by the panel through its ref. Uses lib/checkout/options CANCEL_REASONS and ./shared Label.
'use client'

import React, { useState } from 'react'

import { CANCEL_REASONS } from '@/lib/checkout/options'
import { cancelBlock, prepayToReturn } from '@/lib/checkout/stageRules'
import type { Order } from '@/payload-types'

import { Label, uah } from './shared'

type Props = {
  dialog: React.RefObject<HTMLDialogElement | null>
  busy: boolean
  onCancel: (reason: string, comment: string) => void
  onRefund: () => void
  order: Order
}

export function CancelDialog({ dialog, busy, onCancel, onRefund, order }: Props) {
  const [reason, setReason] = useState('')
  const [comment, setComment] = useState('')
  // Paid: the refund returns money and goods; otherwise the rule's reason (it may depend on the chosen reason)
  const paid = order.paymentStatus === 'paid'
  const blocked = paid ? null : cancelBlock(order, reason || undefined)
  const prepaid = prepayToReturn(order)
  const close = () => dialog.current?.close()
  return (
    <dialog
      aria-label="Скасувати замовлення"
      className="op-dialog"
      onClick={(e) => e.target === e.currentTarget && close()}
      ref={dialog}
    >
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
              <button
                aria-pressed={reason === r.value}
                className={`op-chip${reason === r.value ? ' is-on' : ''}`}
                key={r.value}
                onClick={() => setReason(r.value)}
                type="button"
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <input
          aria-label="Коментар"
          className="op-input op-input--wide"
          onChange={(e) => setComment(e.target.value)}
          placeholder="Коментар (піде в нотатку менеджера)"
          value={comment}
        />
        {paid ? (
          <p className="op-note op-note--warn">
            Замовлення вже оплачене. Спочатку поверніть кошти — повернення запише суму, поверне
            гроші (карткою — через WayForPay) і видасть чек повернення.
          </p>
        ) : blocked ? (
          <p className="op-note op-note--warn">{blocked}</p>
        ) : (
          <p className="op-note">
            Товари повернуться на склад. Покупець отримає повідомлення про скасування.
            {prepaid > 0 &&
              ` Передоплату ${uah(prepaid)} покупець уже вніс карткою — поверніть її (кабінет WayForPay або переказ); нагадування буде в нотатці.`}
          </p>
        )}
        <div className="op-row op-dialog__foot">
          <button className="op-btn op-btn--ghost" onClick={close} type="button">
            Не скасовувати
          </button>
          {paid ? (
            <button className="op-btn op-btn--danger" onClick={onRefund} type="button">
              Спочатку повернути кошти
            </button>
          ) : (
            <button
              className="op-btn op-btn--danger"
              disabled={busy || !reason || !!blocked}
              onClick={() => onCancel(reason, comment)}
              type="button"
            >
              <Label busy={busy} idle="Скасувати замовлення" working="Скасовуємо…" />
            </button>
          )}
        </div>
      </div>
    </dialog>
  )
}
