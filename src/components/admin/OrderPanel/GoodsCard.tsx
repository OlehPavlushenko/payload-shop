// The order panel's «Товари» card (./index): the lines by group (a set, a subscription with its discount and link),
// photos, options, quantity × price and badges, «Змінити товари» (opens ./EditDialog through onEdit) and «Пакувальний
// лист» (./print), then the money breakdown (goods, discounts, bonuses, certificate, delivery, total, refunded,
// bonuses earned). Client component; styles in ./index.scss.
'use client'

import React from 'react'

import type { OrderLine } from '@/lib/checkout/orderLines'
import { orderComposition, subSummary } from '@/lib/orders/composition'
import type { Order } from '@/payload-types'

import { printPacking } from './print'
import { uah, type Data } from './shared'

export function GoodsCard({
  order,
  subs,
  editable,
  onEdit,
}: {
  order: Order
  subs: Data['subs']
  editable: boolean
  onEdit: () => void
}) {
  const d = order.delivery
  const t = order.totals ?? {}
  const phone = order.contact?.phone ?? ''
  const lines = (order.lines ?? []) as OrderLine[]
  const comp = orderComposition(order, { subs })
  const goods = t.subtotal ?? lines.reduce((s, l) => s + l.price * l.quantity, 0)
  const refundedMoney = (order.refunds ?? []).reduce(
    (s, r) => s + (r.money ?? 0) + (r.gift ?? 0) + (r.bonus ?? 0),
    0,
  )
  return (
    <section className="op-card">
      <h3>
        Товари <span>{lines.reduce((s, l) => s + l.quantity, 0)} шт.</span>
        {editable && (
          <button className="op-mini op-print" onClick={() => onEdit()} type="button">
            Змінити товари
          </button>
        )}
        <button
          className={`op-mini${editable ? '' : ' op-print'}`}
          onClick={() =>
            printPacking({
              orderNumber: order.orderNumber ?? '',
              createdAt: order.createdAt,
              name: order.contact?.fullName ?? '',
              phone,
              delivery: d?.summary ?? '',
              waybill: d?.waybill,
              comment: order.contact?.comment,
              giftNote: order.contact?.giftNote,
              lines,
            })
          }
          type="button"
        >
          Пакувальний лист
        </button>
      </h3>
      {comp.groups.map((g, gi) => (
        <section
          className={`op-group${g.kind === 'set' ? ' is-set' : g.kind === 'subscription' ? ' is-sub' : ''}`}
          key={gi}
        >
          {g.kind === 'subscription' && (
            <header className="op-group__head">
              <b>
                ↻ {subSummary(g).title}
                {subSummary(g).status && (
                  <i className={`op-badge ${g.sub?.status === 'cancelled' ? 'is-sale' : 'is-sub'}`}>
                    {subSummary(g).status}
                  </i>
                )}
              </b>
              <span>
                {g.percent ? `−${g.percent}% за підписку` : 'знижка підписки'}
                {g.saving > 0 && <em className="is-minus"> −{uah(g.saving)}</em>}
              </span>
              <small className="op-group__note">
                {subSummary(g).note}
                {g.sub?.id && (
                  <>
                    {' '}
                    <a href={`/admin/collections/subscriptions/${g.sub.id}`}>
                      Відкрити підписку №{g.sub.id}
                    </a>
                  </>
                )}
              </small>
            </header>
          )}
          {g.kind !== 'subscription' && (g.kind === 'set' || comp.groups.length > 1) && (
            <header className="op-group__head">
              <b>{g.title}</b>
              {g.kind === 'set' && (
                <span>
                  {g.percent ? `−${g.percent}% на набір` : g.saving > 0 ? 'знижка набору' : ''}
                  {g.saving > 0 && <em className="is-minus"> −{uah(g.saving)}</em>}
                </span>
              )}
            </header>
          )}
          <ul className="op-lines">
            {[...g.lines, ...(g.wrap ? [g.wrap] : [])].map((l) => {
              const src = lines[l.index]
              return (
                <li key={l.index}>
                  <span className="op-lines__img">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {l.image ? <img alt="" loading="lazy" src={l.image} /> : null}
                    {l.quantity > 1 && <em>{l.quantity}</em>}
                  </span>
                  <span className="op-lines__name">
                    <a href={`/admin/collections/products/${src?.product}`}>{l.title}</a>
                    {l.options && <small>{l.options}</small>}
                    <small>
                      {l === g.wrap ? 'Пакування · ' : ''}
                      {l.quantity} × {uah(l.price)}
                    </small>
                    {l.badges.length > 0 && (
                      <span className="op-badges">
                        {l.badges.map((x, i) => (
                          <i className={`op-badge is-${x.tone}`} key={i}>
                            {x.label}
                            {x.amount ? ` −${uah(x.amount)}` : ''}
                          </i>
                        ))}
                      </span>
                    )}
                  </span>
                  <span className="op-lines__sum">
                    {l.final < l.gross && <s>{uah(l.gross)}</s>}
                    <b>{uah(l.final)}</b>
                  </span>
                </li>
              )
            })}
          </ul>
          {g.card && <p className="op-group__card">Листівка: «{g.card}»</p>}
        </section>
      ))}
      <dl className="op-sum">
        <div>
          <dt>Товари</dt>
          <dd>{uah(goods)}</dd>
        </div>
        {comp.rows.map((r, i) => (
          <div key={i}>
            <dt>{r.label}</dt>
            <dd className="is-minus">−{uah(r.amount)}</dd>
          </div>
        ))}
        {(t.bonusSpent ?? 0) > 0 && (
          <div>
            <dt>Оплачено бонусами</dt>
            <dd className="is-minus">−{uah(t.bonusSpent)}</dd>
          </div>
        )}
        {(t.giftCard ?? 0) > 0 && (
          <div>
            <dt>
              Сертифікат <code>{t.giftCardCode}</code>
            </dt>
            <dd className="is-minus">−{uah(t.giftCard)}</dd>
          </div>
        )}
        <div>
          <dt>Доставка</dt>
          <dd>{d?.free ? 'безкоштовно (платить магазин)' : 'за тарифом перевізника'}</dd>
        </div>
        <div className="op-sum__total">
          <dt>{(t.bonusSpent ?? 0) + (t.giftCard ?? 0) > 0 ? 'До оплати' : 'Разом'}</dt>
          <dd>{uah(order.amount)}</dd>
        </div>
        {refundedMoney > 0 && (
          <div>
            <dt>Повернуто</dt>
            <dd className="is-minus">−{uah(refundedMoney)}</dd>
          </div>
        )}
        {(t.bonusEarned ?? 0) > 0 && (
          <div>
            <dt>Бонусів покупцю</dt>
            <dd>+{uah(t.bonusEarned)}</dd>
          </div>
        )}
      </dl>
    </section>
  )
}
