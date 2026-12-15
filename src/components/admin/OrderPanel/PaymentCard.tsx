// The order panel's «Оплата» card: the sum, the method and its status, «Позначити оплаченим», the Checkbox receipt
// (or «Видати фіскальний чек» when fiscal receipts are on) and the refunds made (sum, when, who, how, their
// receipts). Cash on delivery with a prepayment (lib/checkout/codGuard): what the card paid / is awaited and the rest
// at the post office; the risk notes («Перше замовлення · 1 відмова раніше») for the confirming call. Uses lib/checkout/options PAYMENTS and ./shared.
'use client'

import React from 'react'

import { PAYMENTS, type PaymentType } from '@/lib/checkout/options'
import { paidAction, receiptBlock } from '@/lib/checkout/stageRules'

import { date, Label, payStatus, uah, type Act, type Data } from './shared'

type Props = Pick<Data, 'order' | 'fiscal' | 'codByCarrier'> & {
  busy: string
  act: Act
  cancelled: boolean
}

export function PaymentCard({ order, fiscal, codByCarrier, busy, act, cancelled }: Props) {
  // A cash order's failed card payment was its prepayment; «Позначити оплаченим» / «Передоплату отримано» by the rule
  const payType = (order.payment?.type ?? 'cod') as PaymentType
  const pay: [string, string] | null =
    payType === 'cod' && order.paymentStatus === 'failed'
      ? ['Передоплата не пройшла', 'bad']
      : payStatus(order.paymentStatus)
  const paidBtn = paidAction(order)
  const noReceipt = receiptBlock(order, codByCarrier)
  const refunds = order.refunds ?? []
  return (
    <section className="op-card">
      <h3>Оплата</h3>
      <p className="op-big">{uah(order.amount)}</p>
      <div className="op-row">
        <span>{PAYMENTS[payType]?.label}</span>
        {pay && <span className={`op-badge op-badge--${pay[1]}`}>{pay[0]}</span>}
      </div>
      {payType === 'cod' && (order.payment?.prepay ?? 0) > 0 && (
        <p className="op-note">
          Передоплата {uah(order.payment?.prepay)} —{' '}
          {order.payment?.prepaid ? 'отримано' : 'ще не оплачена'};{' '}
          {order.paymentStatus === 'paid'
            ? 'решту теж отримано'
            : `на пошті ${uah((order.amount ?? 0) - (order.payment?.prepaid ?? order.payment?.prepay ?? 0))}`}
        </p>
      )}
      {order.payment?.risk && !cancelled && (
        <p className="op-note op-note--warn">
          ⚠️ Перевірити перед відправкою: {order.payment.risk}
        </p>
      )}
      <div className="op-row">
        {paidBtn.kind && (
          <button className="op-btn" disabled={!!busy} onClick={() => act('paid')} type="button">
            <Label busy={busy === 'paid'} idle={paidBtn.label} working="Зачекайте…" />
          </button>
        )}
        {order.payment?.receiptId ? (
          <span className="op-row op-row--tight">
            <span className="op-badge op-badge--good">
              Чек{order.payment.receiptFiscalCode ? ` №${order.payment.receiptFiscalCode}` : ''}
            </span>
            {order.payment.receiptUrl && (
              <a
                className="op-link"
                href={order.payment.receiptUrl}
                rel="noreferrer"
                target="_blank"
              >
                відкрити
              </a>
            )}
          </span>
        ) : (
          !cancelled &&
          fiscal &&
          (noReceipt ? (
            <span className="op-muted">{noReceipt}</span>
          ) : (
            <button
              className="op-btn"
              disabled={!!busy}
              onClick={() => act('receipt')}
              type="button"
            >
              <Label
                busy={busy === 'receipt'}
                idle="Видати фіскальний чек"
                working="Видаємо чек…"
              />
            </button>
          ))
        )}
      </div>
      {order.payment?.receiptError && !order.payment.receiptId && (
        <p className="op-note">Чек: {order.payment.receiptError}</p>
      )}
      {refunds.length > 0 && (
        <ul className="op-refunds">
          {refunds.map((r) => (
            <li key={r.id ?? r.at}>
              <span>
                <b>Повернення {uah((r.money ?? 0) + (r.gift ?? 0) + (r.bonus ?? 0))}</b>
                <small>
                  {date(r.at)}
                  {r.by ? ` · ${r.by}` : ''}
                  {r.method === 'card'
                    ? ' · на картку'
                    : r.method === 'transfer'
                      ? ' · переказом'
                      : r.method === 'cash'
                        ? ' · готівкою'
                        : ''}
                  {(r.gift ?? 0) > 0 ? ` · ${uah(r.gift)} на сертифікат` : ''}
                  {(r.bonus ?? 0) > 0 ? ` · ${Math.round((r.bonus ?? 0) / 100)} бонусів` : ''}
                </small>
                {r.wfpStatus && <small>WayForPay: {r.wfpStatus}</small>}
                {r.receiptError && <small className="op-note--bad">Чек: {r.receiptError}</small>}
              </span>
              {r.receiptUrl && (
                <a className="op-link" href={r.receiptUrl} rel="noreferrer" target="_blank">
                  чек повернення
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
