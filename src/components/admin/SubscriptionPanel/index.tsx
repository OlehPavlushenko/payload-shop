// The manager's panel on top of a subscription in the admin (a UI field of collections/Subscriptions): who, the state,
// «Потрібен дзвінок» when the buyer didn't answer, the next delivery (date, the box priced now with the discount, sum,
// payment, address), the buttons — «Створити замовлення зараз» (as if the buyer confirmed), «Надіслати нагадування»,
// «Пропустити», «Перенести» (a date), how often, «Пауза на місяць» / «Відновити», «Дзвінок зроблено», «Скасувати» (a
// reason) — then the orders of the subscription and its history. Data and actions: POST /api/subscriptions/:id/manage
// (lib/subscriptions.server manageEndpoint); the answer redraws the panel, the message line keeps its room. Uses
// @payloadcms/ui useDocumentInfo, the shared admin controls (../ui/controls.scss) and ./index.scss.
'use client'

import { uahWhole } from '@/lib/admin/format'
import { KYIV_TZ } from '@/lib/dates'
import { useDocumentInfo } from '@payloadcms/ui'
import React, { useCallback, useEffect, useState } from 'react'

import { CANCEL_REASONS, SUB_STATUS, intervalLabel, type CancelReason } from '@/lib/subscriptions'
import type { SubView } from '@/lib/subscriptionView.server'

import '../ui/controls.scss'
import './index.scss'

const day = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString('uk-UA', {
        day: 'numeric',
        month: 'long',
        timeZone: KYIV_TZ,
      })
    : '—'
const when = (iso: string) =>
  new Date(iso).toLocaleString('uk-UA', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: KYIV_TZ,
  })
const TONE: Record<string, string> = {
  active: 'good',
  pending: 'warn',
  paused: 'muted',
  cancelled: 'bad',
}
const STAGES: Record<string, string> = {
  processing: 'Нове',
  confirmed: 'Підтверджене',
  shipped: 'Відправлене',
  completed: 'Отримане',
  cancelled: 'Скасоване',
  refunded: 'Повернене',
}

export const SubscriptionPanel: React.FC = () => {
  const { id } = useDocumentInfo()
  const [view, setView] = useState<SubView | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [date, setDate] = useState('')
  const [days, setDays] = useState('')
  const [reason, setReason] = useState<CancelReason>('other')

  const call = useCallback(
    async (action: string, extra: Record<string, unknown> = {}) => {
      if (!id) return
      setBusy(action)
      if (action !== 'view') setMsg(null)
      try {
        const res = await fetch(`/api/subscriptions/${id}/manage`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action, ...extra }),
        })
        const data = await res.json().catch(() => ({}))
        if (data.view) setView(data.view)
        if (action !== 'view')
          setMsg({ ok: !!data.ok, text: data.message || (data.ok ? 'Готово.' : 'Не вдалося.') })
      } catch {
        setMsg({ ok: false, text: 'Немає зв’язку із сервером.' })
      }
      setBusy(null)
    },
    [id],
  )

  // The first load: only the view (no busy state, no message)
  useEffect(() => {
    if (!id) return
    let on = true
    // ?view: the guest copy lets this one through (lib/guest)
    fetch(`/api/subscriptions/${id}/manage?view`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'view' }),
    })
      .then((r) => r.json())
      .then((d) => on && d.view && setView(d.view))
      .catch(() => on && setMsg({ ok: false, text: 'Не вдалося завантажити підписку.' }))
    return () => {
      on = false
    }
  }, [id])

  if (!id) return null
  if (!view) return <div aria-busy className="sub-panel sub-panel--loading" />

  const v = view
  const status = v.status ?? 'active'
  const live = status === 'active' || status === 'paused'
  const btn = (action: string, label: string, extra?: Record<string, unknown>, kind = 'ghost') => (
    <button
      className={`op-btn op-btn--${kind}`}
      disabled={!!busy}
      onClick={() => call(action, extra)}
      type="button"
    >
      {busy === action ? 'Зачекайте…' : label}
    </button>
  )

  return (
    <div className="sub-panel">
      <header className="sub-panel__head">
        <div>
          <h2>
            Підписка №{v.id}{' '}
            <span className={`op-badge op-badge--${TONE[status]}`}>{SUB_STATUS[status].label}</span>
          </h2>
          <p>
            {v.contact.fullName} ·{' '}
            <a href={`tel:${v.contact.phone.replace(/[^\d+]/g, '')}`}>{v.contact.phone}</a> ·{' '}
            {intervalLabel(v.days)} · доставок: {v.count}
          </p>
        </div>
        <a
          className="op-btn op-btn--ghost"
          href={`/subscription/${v.key}`}
          rel="noreferrer"
          target="_blank"
        >
          Сторінка покупця ↗
        </a>
      </header>

      {v.needsCall && (
        <p className="op-note sub-panel__call">
          Покупець не підтвердив доставку {day(v.nextDate)}. Зателефонуйте: створіть замовлення,
          перенесіть або пропустіть доставку. {btn('called', 'Дзвінок зроблено')}
        </p>
      )}

      <p aria-live="polite" className={`sub-panel__msg${msg && !msg.ok ? ' is-bad' : ''}`}>
        {msg?.text}
      </p>

      <div className="sub-panel__grid">
        <section className="op-card">
          <h3>
            {status === 'paused' ? 'Пауза до' : 'Наступна доставка'}{' '}
            <span>{day(status === 'paused' ? v.pausedUntil : v.nextDate)}</span>
          </h3>
          <ul className="sub-panel__box">
            {v.box.lines.map((l) => (
              <li key={`${l.product}-${l.variant}`}>
                <span>
                  {l.title} × {l.quantity}
                  {!l.available && <small className="is-bad"> · немає в наявності</small>}
                </span>
                <b>{uahWhole(l.total)}</b>
              </li>
            ))}
          </ul>
          <p className="sub-panel__sum">
            Разом <b>{uahWhole(v.box.goods)}</b>
            {v.box.percent > 0 && (
              <span className="op-muted">
                {' '}
                з підпискою −{v.box.percent}% (без неї {uahWhole(v.box.subtotal)})
              </span>
            )}
          </p>
          <p className="op-muted">
            {v.payment === 'cod' ? 'Оплата при отриманні' : 'Оплата карткою'} ·{' '}
            {v.delivery || 'адреса не вказана'}
          </p>
          {status === 'active' && (
            <div className="op-row">
              {btn('confirm', 'Створити замовлення зараз', undefined, 'primary')}
              {btn('remind', 'Надіслати нагадування')}
              {btn('skip', 'Пропустити')}
            </div>
          )}
        </section>

        <section className="op-card">
          <h3>Керування</h3>
          {live ? (
            <>
              <div className="op-fields">
                <label>
                  Перенести на
                  <input
                    className="op-input sub-panel__date"
                    onChange={(e) => setDate(e.target.value)}
                    type="date"
                    value={date}
                  />
                </label>
                <button
                  className="op-btn"
                  disabled={!!busy || !date}
                  onClick={() => call('move', { date })}
                  type="button"
                >
                  Перенести
                </button>
              </div>
              <div className="op-fields">
                <label>
                  Кожні, днів
                  <input
                    className="op-input"
                    max={180}
                    min={7}
                    onChange={(e) => setDays(e.target.value)}
                    placeholder={String(v.days)}
                    type="number"
                    value={days}
                  />
                </label>
                <button
                  className="op-btn"
                  disabled={!!busy || !days}
                  onClick={() => call('interval', { days: Number(days) })}
                  type="button"
                >
                  Змінити
                </button>
              </div>
              <div className="op-row">
                {status === 'paused'
                  ? btn('resume', 'Відновити')
                  : btn('pause', 'Пауза на місяць', { months: 1 })}
                {btn(
                  'payment',
                  v.payment === 'cod' ? 'Перевести на картку' : 'Перевести на післяплату',
                  { payment: v.payment === 'cod' ? 'card' : 'cod' },
                )}
              </div>
            </>
          ) : (
            <p className="op-muted">
              {status === 'pending'
                ? 'Почнеться, щойно перше замовлення оплатять.'
                : 'Підписку скасовано.'}
            </p>
          )}
          {status !== 'cancelled' && (
            <div className="op-fields sub-panel__cancel">
              <label>
                Причина скасування
                <select
                  className="op-input"
                  onChange={(e) => setReason(e.target.value as CancelReason)}
                  value={reason}
                >
                  {(Object.keys(CANCEL_REASONS) as CancelReason[]).map((r) => (
                    <option key={r} value={r}>
                      {CANCEL_REASONS[r]}
                    </option>
                  ))}
                </select>
              </label>
              {btn('cancel', 'Скасувати підписку', { reason })}
            </div>
          )}
        </section>

        <section className="op-card">
          <h3>Замовлення</h3>
          {v.orders.length ? (
            <ul className="sub-panel__list">
              {v.orders.map((o) => (
                <li key={o.number}>
                  <a href={`/admin/collections/orders/${o.id}`}>№{o.number}</a>
                  <span className="op-muted">
                    {day(o.date)} · {STAGES[o.status] ?? o.status}
                    {o.paid ? ' · оплачено' : ''}
                  </span>
                  <b>{uahWhole(o.amount)}</b>
                </li>
              ))}
            </ul>
          ) : (
            <p className="op-muted">Ще немає.</p>
          )}
        </section>

        <section className="op-card">
          <h3>Історія</h3>
          <ol className="sub-panel__list sub-panel__log">
            {v.timeline.slice(0, 30).map((e, i) => (
              <li key={i}>
                <span>{e.note}</span>
                <small className="op-muted">
                  {e.at ? when(e.at) : ''} · {e.by}
                </small>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  )
}
