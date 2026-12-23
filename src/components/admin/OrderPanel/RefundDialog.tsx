// «Повернення коштів» window of the order panel (native <dialog>, like the cancel window): the whole order or chosen
// lines with quantities (up to what is left to refund), the reason as chips, «Товар повернувся на склад», how the
// money went back when it can't go back by card (переказ / готівка), a comment. The sums are computed on the server
// (action refundPlan, lib/checkout/refund.server) and shown in a block of fixed height: goods, money (to the card or
// by hand), back onto the certificate, back as bonuses, earned bonuses taken off. «Повернути» runs action refund.
// Client component; styles in ./index.scss (.op-dialog, .op-refund).
'use client'

import React, { useEffect, useMemo, useState } from 'react'

import type { OrderLine } from '@/lib/checkout/orderLines'
import type { Order } from '@/payload-types'
import { uahExact } from '@/lib/admin/format'

type Plan = {
  goods: number
  money: number
  gift: number
  bonus: number
  bonusVoid: number
  full: boolean
}

const REASONS = [
  { value: 'return', label: 'Повернув товар' },
  { value: 'defect', label: 'Брак / пошкодження' },
  { value: 'wrong', label: 'Не той товар' },
  { value: 'cancel', label: 'Скасування після оплати' },
  { value: 'other', label: 'Інше' },
]
const METHODS = [
  { value: 'transfer', label: 'Переказ на картку' },
  { value: 'cash', label: 'Готівкою' },
  { value: 'other', label: 'Інше' },
]
const NOTHING_PICKED = 'Оберіть, що повертаємо.'
const uah = uahExact

export function RefundDialog({
  dialog,
  order,
  onDone,
}: {
  dialog: React.RefObject<HTMLDialogElement | null>
  order: Order
  onDone: () => void
}) {
  const lines = useMemo(() => (order.lines ?? []) as OrderLine[], [order.lines])
  // What is left to refund on each line
  const left = useMemo(() => {
    const done = new Map<number, number>()
    for (const r of order.refunds ?? [])
      for (const l of (r.lines ?? []) as { index: number; quantity: number }[])
        done.set(l.index, (done.get(l.index) ?? 0) + l.quantity)
    return lines.map((l, i) => l.quantity - (done.get(i) ?? 0))
  }, [lines, order.refunds])

  const [qty, setQty] = useState<number[]>(() => left.map((q) => q))
  const [reason, setReason] = useState('')
  const [restock, setRestock] = useState(true)
  const [method, setMethod] = useState('')
  const [comment, setComment] = useState('')
  const [plan, setPlan] = useState<Plan | null>(null)
  const [planError, setPlanError] = useState('')
  const [busy, setBusy] = useState(false)
  const card = order.payment?.type === 'card' && !!order.payment?.reference
  const picked = qty.map((q, index) => ({ index, quantity: q })).filter((l) => l.quantity > 0)
  const key = JSON.stringify(picked)

  const call = async (action: string, body: object) => {
    const r = await fetch(
      `/api/orders/${order.id}/manage${action === 'refundPlan' ? '?plan' : ''}`,
      {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...body }),
      },
    )
    return (await r.json().catch(() => ({}))) as { ok?: boolean; message?: string; plan?: Plan }
  }

  // Nothing picked: no sums, a hint instead (adjusted while rendering, not in an effect)
  if (!picked.length && (plan !== null || planError !== NOTHING_PICKED)) {
    setPlan(null)
    setPlanError(NOTHING_PICKED)
  }
  // The sums from the server whenever the choice changes
  useEffect(() => {
    if (!picked.length) return
    let live = true
    const t = setTimeout(async () => {
      const d = await call('refundPlan', { lines: picked })
      if (!live) return
      if (d.ok && d.plan) {
        setPlan(d.plan)
        setPlanError('')
      } else {
        setPlan(null)
        setPlanError(d.message || 'Не вдалося порахувати')
      }
    }, 250)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  const needMethod = !!plan && plan.money > 0 && !card
  const ready = !!plan && !!reason && (!needMethod || !!method) && !busy
  const close = () => dialog.current?.close()

  async function submit() {
    if (!ready) return
    setBusy(true)
    const d = await call('refund', {
      lines: picked,
      reason,
      restock,
      method: needMethod ? method : undefined,
      comment,
    })
    setBusy(false)
    if (!d.ok) return setPlanError(d.message || 'Не вдалося')
    close()
    onDone()
  }

  const chip = (on: boolean) => `op-chip${on ? ' is-on' : ''}`

  return (
    <dialog
      aria-label="Повернення коштів"
      className="op-dialog op-refund"
      onClick={(e) => e.target === e.currentTarget && close()}
      ref={dialog}
    >
      <div className="op-dialog__box">
        <header className="op-dialog__head">
          <h2>Повернення коштів</h2>
          <button aria-label="Закрити" className="op-dialog__x" onClick={close} type="button">
            ×
          </button>
        </header>

        <div>
          <div className="op-refund__lines-head">
            <span className="op-dialog__hint">Що повертаємо</span>
            <button className="op-link" onClick={() => setQty(left.map((q) => q))} type="button">
              Усе замовлення
            </button>
          </div>
          <ul className="op-refund__lines">
            {lines.map((l, i) => (
              <li className={left[i] <= 0 ? 'is-done' : ''} key={i}>
                <span className="op-refund__title">
                  {l.title}
                  {l.options ? <small> · {l.options}</small> : null}
                  <small>
                    {left[i] <= 0 ? 'уже повернуто' : `${uah(l.price)} · можна ${left[i]} шт.`}
                  </small>
                </span>
                <span className="op-refund__qty">
                  <button
                    aria-label="Менше"
                    disabled={left[i] <= 0 || qty[i] <= 0}
                    onClick={() => setQty((q) => q.map((x, j) => (j === i ? x - 1 : x)))}
                    type="button"
                  >
                    −
                  </button>
                  <b>{left[i] <= 0 ? 0 : qty[i]}</b>
                  <button
                    aria-label="Більше"
                    disabled={left[i] <= 0 || qty[i] >= left[i]}
                    onClick={() => setQty((q) => q.map((x, j) => (j === i ? x + 1 : x)))}
                    type="button"
                  >
                    +
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <span className="op-dialog__hint">Причина</span>
          <div aria-label="Причина повернення" className="op-row" role="group">
            {REASONS.map((r) => (
              <button
                aria-pressed={reason === r.value}
                className={chip(reason === r.value)}
                key={r.value}
                onClick={() => setReason(r.value)}
                type="button"
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <label className="op-check">
          <input checked={restock} onChange={(e) => setRestock(e.target.checked)} type="checkbox" />
          Товар повернувся на склад
        </label>

        {/* The sums: a block of fixed height, the states swap inside it */}
        <div aria-live="polite" className="op-refund__sum">
          {plan ? (
            <dl>
              <div>
                <dt>До повернення</dt>
                <dd>
                  <b>{uah(plan.goods)}</b>
                </dd>
              </div>
              {plan.money > 0 && (
                <div>
                  <dt>{card ? 'Гроші на картку (WayForPay)' : 'Гроші вручну'}</dt>
                  <dd>{uah(plan.money)}</dd>
                </div>
              )}
              {plan.gift > 0 && (
                <div>
                  <dt>Назад на сертифікат {order.totals?.giftCardCode}</dt>
                  <dd>{uah(plan.gift)}</dd>
                </div>
              )}
              {plan.bonus > 0 && (
                <div>
                  <dt>Назад бонусами</dt>
                  <dd>{Math.round(plan.bonus / 100)} бонусів</dd>
                </div>
              )}
              {plan.bonusVoid > 0 && (
                <div>
                  <dt>Нараховані бонуси знімаємо</dt>
                  <dd>−{Math.round(plan.bonusVoid / 100)}</dd>
                </div>
              )}
            </dl>
          ) : (
            <p className="op-note">{planError || 'Рахуємо…'}</p>
          )}
        </div>

        {needMethod && (
          <div>
            <span className="op-dialog__hint">
              Як повернули гроші (оплата була{' '}
              {order.payment?.type === 'cod' ? 'при отриманні' : 'переказом'})
            </span>
            <div aria-label="Спосіб повернення" className="op-row" role="group">
              {METHODS.map((m) => (
                <button
                  aria-pressed={method === m.value}
                  className={chip(method === m.value)}
                  key={m.value}
                  onClick={() => setMethod(m.value)}
                  type="button"
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <input
          aria-label="Коментар"
          className="op-input op-input--wide"
          onChange={(e) => setComment(e.target.value)}
          placeholder="Коментар (необовʼязково)"
          value={comment}
        />
        <p className="op-note">
          {order.payment?.receiptId ? 'Буде видано чек повернення (Checkbox). ' : ''}
          {plan?.full
            ? 'Замовлення стане «Повернене». '
            : plan
              ? 'Замовлення стане «Частково повернене». '
              : ''}
          Покупець отримає лист і повідомлення в Telegram, якщо підписаний.
        </p>
        {planError && plan && <p className="op-note op-note--bad">{planError}</p>}

        <div className="op-row op-dialog__foot">
          <button className="op-btn op-btn--ghost" onClick={close} type="button">
            Не повертати
          </button>
          <button
            className="op-btn op-btn--danger"
            disabled={!ready}
            onClick={submit}
            type="button"
          >
            <span className="op-swap">
              <span style={busy ? { visibility: 'hidden' } : undefined}>
                Повернути {plan ? uah(plan.goods) : ''}
              </span>
              <span style={busy ? undefined : { visibility: 'hidden' }}>Повертаємо…</span>
            </span>
          </button>
        </div>
      </div>
    </dialog>
  )
}
