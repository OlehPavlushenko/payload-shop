// «Замовлення №N створено» after the «Нове замовлення» form: whether it starts confirmed, the buyer's link to copy
// (card payment, tracking), «Відкрити замовлення» and «Ще одне замовлення».
'use client'

import Link from 'next/link'
import React, { useState } from 'react'

import type { PaymentType } from '@/lib/checkout/options'

export function OrderCreated({
  done,
  confirmed,
  payment,
}: {
  done: { id: number; number: number; link: string }
  confirmed: boolean
  payment: PaymentType
}) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="op-card new-order__done">
      <b className="op-big">Замовлення №{done.number} створено</b>
      <p className="op-muted">
        {confirmed
          ? 'Воно вже «Підтверджене» — можна збирати й створювати ТТН.'
          : 'Воно в «Нових» — підтвердьте після дзвінка.'}
        {payment === 'card'
          ? ' Надішліть покупцю посилання — там кнопка оплати карткою.'
          : ' Посилання на сторінку замовлення можна надіслати покупцю: там статус і ТТН.'}
      </p>
      <div className="op-row">
        <input
          aria-label="Посилання для покупця"
          className="op-input new-order__link"
          readOnly
          value={done.link}
        />
        <button
          className="op-btn"
          onClick={() => {
            void navigator.clipboard?.writeText(done.link)
            setCopied(true)
          }}
          type="button"
        >
          <span className="op-swap">
            <span style={{ visibility: copied ? 'hidden' : undefined }}>Копіювати</span>
            <span style={{ visibility: copied ? undefined : 'hidden' }}>Скопійовано</span>
          </span>
        </button>
      </div>
      <div className="op-row">
        <Link
          className="op-btn op-btn--primary op-btn--lg"
          href={`/admin/collections/orders/${done.id}`}
        >
          Відкрити замовлення
        </Link>
        <button
          className="op-btn op-btn--lg"
          onClick={() => window.location.reload()}
          type="button"
        >
          Ще одне замовлення
        </button>
      </div>
    </div>
  )
}
