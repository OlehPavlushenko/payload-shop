// The right column of «Нове замовлення»: the sums priced by the server (goods, discounts and promo codes, delivery,
// «До сплати»), the promo code field, «Уже узгоджено» and «Створити замовлення» with its message.
// Uses lib/admin/format uahExact, ./useNewOrder.
'use client'

import React from 'react'

import { uahExact } from '@/lib/admin/format'

import type { Preview } from './newOrderKit'
import type { useNewOrder } from './useNewOrder'

export function OrderSums({
  form,
  pv,
  totalWithDelivery,
}: {
  form: ReturnType<typeof useNewOrder>
  /** The server's prices for these goods (null: no goods or not priced yet). */
  pv: Preview | null
  totalWithDelivery: number
}) {
  const { busy, code, confirmed, d, lines, message, pricing, setCode, setConfirmed, submit } = form
  // The engine's subtotal leaves the gift out while its discount («Шейкер у подарунок −288 ₴») is listed: the gift's
  // full price goes into «Товари» so the rows add up to «До сплати»
  const gifts = (pv?.lines ?? [])
    .filter((l) => l.gift)
    .reduce((s, l) => s + l.price * l.quantity, 0)
  return (
    <aside className="new-order__side">
      <section className="op-card no-summary">
        <h2>Разом</h2>
        <dl>
          <div>
            <dt>Товари</dt>
            <dd>
              {uahExact(
                pv ? pv.subtotal + gifts : lines.reduce((s, l) => s + l.price * l.quantity, 0),
              )}
            </dd>
          </div>
          {(pv?.applied ?? []).map((a, i) => (
            <div className="is-off" key={i}>
              <dt>{a.code ? `Промокод ${a.code}` : a.title}</dt>
              <dd>−{uahExact(a.amount)}</dd>
            </div>
          ))}
          <div>
            <dt>Доставка</dt>
            <dd>
              {pv?.freeShipping && d.method !== 'courier'
                ? 'безкоштовно'
                : 'за тарифом перевізника'}
            </dd>
          </div>
          <div className="no-summary__total">
            <dt>До сплати</dt>
            <dd aria-busy={pricing && lines.length > 0}>{uahExact(totalWithDelivery)}</dd>
          </div>
        </dl>
        <label className="no-field">
          <span>Промокод</span>
          <input
            className="op-input op-input--wide"
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            value={code}
          />
          <small
            className={`no-code ${pv?.code && !pv.code.ok && !pv.code.info ? 'no-bad' : 'op-muted'}`}
          >
            {code && pv?.code?.message ? pv.code.message : ''}
          </small>
        </label>
        <label className="no-confirm">
          <input
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            type="checkbox"
          />
          <span>Уже узгоджено з покупцем — одразу «Підтверджене»</span>
        </label>
        <button
          className="op-btn op-btn--primary op-btn--lg no-submit"
          disabled={busy || !lines.length}
          onClick={() => void submit()}
          type="button"
        >
          <span className="op-swap">
            <span style={{ visibility: busy ? 'hidden' : undefined }}>Створити замовлення</span>
            <span style={{ visibility: busy ? undefined : 'hidden' }}>Створюємо…</span>
          </span>
        </button>
        <p className="no-message no-bad" role={message ? 'alert' : undefined}>
          {message || ' '}
        </p>
      </section>
    </aside>
  )
}
