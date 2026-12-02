// The actions on one «Незавершені» row (client): «Подзвонити» opens the call card — the number as a tel: link, Viber
// and Telegram chats, a ready message to copy (with the buyer's link) — «Посилання» copies the link (the
// resume link for a checkout: the same cart and form; the order page for a declined card: pay again or cash on
// delivery), «Опрацьовано» asks for the outcome and marks the row (POST /api/checkout-drafts/:id/handle or the
// order's recoveryHandled); «Повернути в роботу» undoes it. Uses @payloadcms/ui toast and next/navigation.
'use client'

import { toast } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

const OUTCOMES = [
  ['no_answer', 'Не відповідає'],
  ['later', 'Оформить пізніше'],
  ['sent_link', 'Надіслали посилання'],
  ['by_phone', 'Оформили по телефону'],
  ['refused', 'Відмовився'],
  ['other', 'Інше'],
]

type Props = {
  kind: 'draft' | 'order'
  docId: number
  open: boolean
  phone: string
  firstName: string
  items: string
  link: string
  reason: string
}

export function RecoveryActions({ kind, docId, open, phone, firstName, items, link, reason }: Props) {
  const router = useRouter()
  const [card, setCard] = useState(false)
  const [closing, setClosing] = useState(false)
  const [outcome, setOutcome] = useState('sent_link')
  const tel = phone.replace(/\D/g, '')
  const hi = firstName ? `Добрий день, ${firstName}!` : 'Добрий день!'
  const message =
    reason === 'card_failed' || reason === 'not_paid'
      ? `${hi} Бачимо, що оплата вашого замовлення не завершилась. Можна спробувати ще раз або оплатити при отриманні — ось посилання: ${link}`
      : `${hi} Ви почали оформлювати замовлення (${items}). Ми зберегли кошик і ваші дані — завершити можна за посиланням: ${link}`

  const copy = (text: string, what: string) => navigator.clipboard.writeText(text).then(() => toast.success(`${what} скопійовано`))

  async function mark(reopen = false) {
    const r =
      kind === 'draft'
        ? await fetch(`/api/checkout-drafts/${docId}/handle`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ outcome, reopen }),
          })
        : await fetch(`/api/orders/${docId}/manage`, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'recoveryHandled', reopen }),
          })
    const d = await r.json().catch(() => ({}))
    if (!d.ok) return toast.error(d.message || 'Не вдалося')
    setClosing(false)
    router.refresh()
  }

  if (!open) {
    return (
      <div className="recovery__actions">
        <button className="op-btn op-btn--ghost" onClick={() => mark(true)} type="button">
          Повернути в роботу
        </button>
      </div>
    )
  }

  return (
    <div className="recovery__actions">
      <button className="op-btn op-btn--primary" onClick={() => setCard((c) => !c)} type="button">
        Подзвонити
      </button>
      {link && (
        <button className="op-btn op-btn--ghost" onClick={() => copy(link, 'Посилання')} title="Скопіювати посилання, за яким клієнт продовжить оформлення" type="button">
          Посилання
        </button>
      )}
      {closing ? (
        <span className="recovery__close">
          <select aria-label="Результат" onChange={(e) => setOutcome(e.target.value)} value={outcome}>
            {(kind === 'draft' ? OUTCOMES : OUTCOMES.filter(([v]) => v !== 'by_phone')).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
          <button className="op-btn op-btn--primary" onClick={() => mark()} type="button">
            Готово
          </button>
        </span>
      ) : (
        <button className="op-btn op-btn--ghost" onClick={() => setClosing(true)} type="button">
          ✓ Опрацьовано
        </button>
      )}

      {card && (
        <div className="recovery__card">
          <a className="recovery__phone" href={`tel:+${tel}`}>
            {phone}
          </a>
          <p className="op-row">
            <a className="op-btn op-btn--ghost" href={`viber://chat?number=%2B${tel}`}>
              Viber
            </a>
            <a className="op-btn op-btn--ghost" href={`https://t.me/+${tel}`} rel="noreferrer" target="_blank">
              Telegram
            </a>
            <button className="op-btn op-btn--ghost" onClick={() => copy(phone, 'Номер')} type="button">
              Копіювати номер
            </button>
          </p>
          <p className="op-muted">Повідомлення клієнту:</p>
          <p className="op-note">{message}</p>
          <button className="op-btn" onClick={() => copy(message, 'Повідомлення')} type="button">
            Копіювати повідомлення
          </button>
        </div>
      )}
    </div>
  )
}
