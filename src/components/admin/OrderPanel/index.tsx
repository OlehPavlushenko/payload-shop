// The manager's panel on top of an order in the admin (a UI field of the orders collection), in the look of the
// shop's admin (Analytics, «Незавершені»):
// - header: «Замовлення №…», date and where the buyer came from, «↻ Підписка · …» linking to the subscription; the next step as one button and «Скасувати»
//   (a window: the reason as chips, a comment into the manager's note, the goods go back to stock); under it the
//   stage stepper Нове → Підтверджене → Відправлене → Отримане (click a step to move there), or a red line with
//   the cancel reason;
// - left: the goods (photos, options, quantity × price; «Змінити товари» = ./EditDialog before the ТТН / payment) with the money breakdown (goods, «Більше — вигідніше»,
//   promo code, delivery, total), then delivery: the carrier's logo, the address, and the waybill — the Nova
//   Poshta ТТН with its status, label PDF, tracking, delete; or weight / places / cash on delivery, the price
//   beforehand and «Створити ТТН»; a number typed by hand for other carriers;
// - right: the buyer (call, copy, Viber / Telegram / WhatsApp, e-mail, «Статус у Telegram», «не телефонувати»,
//   comment, other orders of this phone), the payment (sum, method, status, «Позначити оплаченим», the Checkbox
//   receipt, «Повернення коштів» (./RefundDialog) and the refunds made), the manager's note (saved here);
// - left, under the delivery: «Хронологія» (./Timeline: what happened, when, who) — the left column is the shorter one. A paid
//   card order can't be just cancelled: the cancel window sends to the refund first.
// Parts: ./useOrderManage (data and actions through /api/orders/:id/manage, collections/Orders/endpoints; after an
// action the page reloads so the form below shows the same data), ./StageBar, ./TtnCard, ./PaymentCard,
// ./CancelDialog, ./RefundDialog, ./shared. While it loads a skeleton of the panel's size holds the place, buttons
// keep their width while busy. «Пакувальний лист» (goods card) and «Надрукувати листівку» (the gift note) print
// through ./print. Uses @payloadcms/ui useDocumentInfo; styles in ./index.scss.
'use client'

import { useDocumentInfo } from '@payloadcms/ui'
import React, { useEffect, useRef, useState } from 'react'

import { CHANNELS, type Channel } from '@/lib/attribution'
import type { OrderLine } from '@/lib/checkout/placeOrder.server'
import type { PaymentType } from '@/lib/checkout/options'
import { orderComposition, subSummary } from '@/lib/orders/composition'

import { CancelDialog } from './CancelDialog'
import { Timeline } from './Timeline'
import { EditDialog } from './EditDialog'
import { PaymentCard } from './PaymentCard'
import { RefundDialog } from './RefundDialog'
import { cardTexts, printCards, printPacking } from './print'
import { copy, date, Label, stage, uah } from './shared'
import { cancelBlock, stageBlock } from '@/lib/checkout/stageRules'

import { StageBar } from './StageBar'
import { TtnCard } from './TtnCard'
import { useOrderManage } from './useOrderManage'
import './index.scss'
import { askConfirm } from '@/components/admin/ui/askConfirm'

const NEXT: Record<string, { status: string; label: string } | undefined> = {
  processing: { status: 'confirmed', label: 'Підтвердити замовлення' },
  confirmed: { status: 'shipped', label: 'Позначити відправленим' },
  shipped: { status: 'completed', label: 'Покупець отримав' },
}

export const OrderPanel: React.FC = () => {
  const { id } = useDocumentInfo()
  const { data, error, busy, price, act } = useOrderManage(id)
  const [note, setNote] = useState<string | null>(null)
  const cancelDialog = useRef<HTMLDialogElement>(null)
  const refundDialog = useRef<HTMLDialogElement>(null)
  const editDialog = useRef<HTMLDialogElement>(null)
  // The page is an order's form: Payload's «Востаннє змінено» strip goes (./index.scss .order-form)
  useEffect(() => {
    document.documentElement.classList.add('order-form')
    return () => document.documentElement.classList.remove('order-form')
  }, [])

  if (!id) return null
  if (!data) {
    return (
      <div aria-busy={!error} className="order-panel order-panel--loading">
        {error || (
          <>
            <span className="op-skel op-skel--title" />
            <span className="op-skel op-skel--steps" />
            <span className="op-skel-grid">
              <span className="op-skel op-skel--card" />
              <span className="op-skel op-skel--card" />
            </span>
            <span className="op-skel op-skel--wide" />
          </>
        )}
      </div>
    )
  }

  const { order, others } = data
  // A stage change, with a question before «Відправлене» without a ТТН
  const toStage = async (status: string) => {
    if (
      status === 'shipped' &&
      !order.delivery?.waybill &&
      !(await askConfirm({
        title: 'Відправлено без ТТН?',
        text: 'ТТН ще немає. Позначити замовлення відправленим без неї?',
        ok: 'Позначити відправленим',
      }))
    )
      return
    // Nova Poshta doesn't show the parcel as received yet
    if (
      status === 'completed' &&
      data.track &&
      data.track.stage !== 'good' &&
      !(await askConfirm({
        title: 'Покупець отримав?',
        text: `Нова Пошта показує: «${data.track.status}». Позначити, що покупець отримав?`,
        ok: 'Позначити отриманим',
      }))
    )
      return
    void act('stage', { status }, true, `Етап: ${stage(status)?.label ?? status}`)
  }
  const next = NEXT[order.status ?? '']
  const nextBlocked = next ? stageBlock(order, next.status) : null
  // Cancel is shown while it can happen for some reason («Не забрав посилку» for a parcel on its way) or a refund leads on
  const closedCancel = order.paymentStatus !== 'paid' && !!cancelBlock(order, 'refused')
  const d = order.delivery
  const cancelled = order.status === 'cancelled' || order.status === 'refunded'
  const partly = order.status === 'partiallyRefunded'
  // Money taken (or covered by a certificate / bonuses): a refund, not a plain cancel (lib/checkout/refund.server)
  const canRefund =
    !cancelled &&
    (order.paymentStatus === 'paid' ||
      partly ||
      (order.payment?.type === 'cod' && order.status === 'completed'))
  const refunds = order.refunds ?? []
  // «Змінити товари»: before the ТТН, payment, receipt or a refund (the server checks the same: editOrder.server)
  const editable =
    (order.status === 'processing' || order.status === 'confirmed') &&
    !order.delivery?.waybill &&
    order.paymentStatus !== 'paid' &&
    !order.payment?.receiptUrl &&
    !refunds.length
  const refundedMoney = refunds.reduce(
    (s, r) => s + (r.money ?? 0) + (r.gift ?? 0) + (r.bonus ?? 0),
    0,
  )
  const phone = order.contact?.phone ?? ''
  const digits = phone.replace(/\D/g, '')
  const lines = (order.lines ?? []) as OrderLine[]
  const comp = orderComposition(order, { subs: data.subs })
  const t = order.totals ?? {}
  const goods = t.subtotal ?? lines.reduce((s, l) => s + l.price * l.quantity, 0)
  const channel = CHANNELS[(order.source?.channel ?? 'direct') as Channel]
  const noteValue = note ?? order.managerNote ?? ''
  const initials = (order.contact?.fullName ?? '?')
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div className="order-panel">
      {/* ── Header ── */}
      <header className="order-panel__head">
        <div className="order-panel__title">
          <h2>Замовлення №{order.orderNumber}</h2>
          <p>
            {date(order.createdAt)}
            {channel && <span> · {channel}</span>}
            {order.source?.utmCampaign && <span> · {order.source.utmCampaign}</span>}
          </p>
          {/* «Підписка» (lib/subscriptions.server): the order that started it, or its N-th delivery */}
          {order.subscription?.ref && (
            <a
              className="op-badge op-badge--good order-panel__sub"
              href={`/admin/collections/subscriptions/${order.subscription.ref}`}
            >
              ↻ Підписка ·{' '}
              {(order.subscription.seq ?? 1) <= 1
                ? 'перше замовлення'
                : `доставка №${order.subscription.seq}`}
            </a>
          )}
        </div>
        <div className="order-panel__actions">
          {next && !cancelled && (
            <button
              className="op-btn op-btn--primary op-btn--lg"
              disabled={!!busy || !!nextBlocked}
              onClick={() => toStage(next.status)}
              title={nextBlocked ?? undefined}
              type="button"
            >
              <Label busy={busy === 'stage'} idle={next.label} working="Зачекайте…" />
            </button>
          )}
          {canRefund && (
            <button
              className="op-btn op-btn--ghost op-btn--lg"
              onClick={() => refundDialog.current?.showModal()}
              type="button"
            >
              Повернення коштів
            </button>
          )}
          {!cancelled && !partly && order.status !== 'completed' && !closedCancel && (
            <button
              className="op-btn op-btn--ghost op-btn--lg"
              onClick={() => cancelDialog.current?.showModal()}
              type="button"
            >
              Скасувати
            </button>
          )}
        </div>
      </header>

      <StageBar busy={busy} toStage={toStage} cancelled={cancelled} order={order} partly={partly} />

      <div className="order-panel__grid">
        {/* ── Left: goods, delivery ── */}
        <div className="order-panel__col">
          <section className="op-card">
            <h3>
              Товари <span>{lines.reduce((s, l) => s + l.quantity, 0)} шт.</span>
              {editable && (
                <button
                  className="op-mini op-print"
                  onClick={() => editDialog.current?.showModal()}
                  type="button"
                >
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
                        <i
                          className={`op-badge ${g.sub?.status === 'cancelled' ? 'is-sale' : 'is-sub'}`}
                        >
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
                        {g.percent ? `−${g.percent}% на набір` : 'знижка набору'}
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

          <TtnCard
            act={act}
            busy={busy}
            cancelled={cancelled}
            order={order}
            price={price}
            sender={data.sender}
            track={data.track}
            trackUrl={data.trackUrl}
          />

          <Timeline events={data.timeline ?? []} />
        </div>

        {/* ── Right: buyer, payment, note ── */}
        <div className="order-panel__col">
          <section className="op-card">
            <h3>Покупець</h3>
            <div className="op-buyer">
              <span aria-hidden className="op-buyer__avatar">
                {initials}
              </span>
              <div>
                <b>{order.contact?.fullName || 'Без імені'}</b>
                {order.customerEmail && (
                  <a className="op-muted" href={`mailto:${order.customerEmail}`}>
                    {order.customerEmail}
                  </a>
                )}
              </div>
            </div>
            {phone && (
              <>
                <div className="op-phone">
                  <a href={`tel:+${digits}`}>{phone}</a>
                  <button
                    className="op-mini"
                    onClick={() => copy(phone, 'Номер скопійовано')}
                    type="button"
                  >
                    копіювати
                  </button>
                </div>
                <div className="op-row op-row--tight">
                  <a className="op-chip" href={`viber://chat?number=%2B${digits}`}>
                    Viber
                  </a>
                  <a
                    className="op-chip"
                    href={`https://t.me/+${digits}`}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Telegram
                  </a>
                  <a
                    className="op-chip"
                    href={`https://wa.me/${digits}`}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    WhatsApp
                  </a>
                </div>
              </>
            )}
            <div className="op-row op-row--tight">
              {order.contact?.telegramChat && (
                <span className="op-badge op-badge--good">Отримує статус у Telegram</span>
              )}
              {order.contact?.dontCall && (
                <span className="op-badge op-badge--warn">Просить не телефонувати</span>
              )}
            </div>
            {order.contact?.comment && (
              <blockquote className="op-quote">{order.contact.comment}</blockquote>
            )}
            {order.contact?.giftNote && (
              <blockquote className="op-quote op-quote--gift">
                {order.contact.giftNote}
                {cardTexts(order.contact.giftNote).length > 0 && (
                  <button
                    className="op-mini op-quote__action"
                    onClick={() =>
                      printCards(cardTexts(order.contact?.giftNote), order.orderNumber ?? '')
                    }
                    type="button"
                  >
                    {cardTexts(order.contact.giftNote).length > 1
                      ? 'Надрукувати листівки'
                      : 'Надрукувати листівку'}{' '}
                    (A6)
                  </button>
                )}
              </blockquote>
            )}
            {others.length > 0 && (
              <div className="op-others">
                <p className="op-muted">Інші замовлення цього телефону</p>
                <ul>
                  {others.map((o) => (
                    <li key={o.id}>
                      <a className="op-link" href={`/admin/collections/orders/${o.id}`}>
                        №{o.orderNumber}
                      </a>
                      <span>{stage(o.status)?.label}</span>
                      <b>{uah(o.amount)}</b>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <PaymentCard
            act={act}
            busy={busy}
            cancelled={cancelled}
            codByCarrier={data.codByCarrier}
            fiscal={data.fiscal}
            order={order}
          />

          <section className="op-card">
            <h3>Нотатка менеджера</h3>
            <textarea
              aria-label="Нотатка менеджера"
              className="op-textarea"
              onChange={(e) => setNote(e.target.value)}
              placeholder="Видно лише в адмінці: домовленості з покупцем, що покласти в посилку…"
              rows={3}
              value={noteValue}
            />
            <div className="op-row">
              <button
                className="op-btn"
                disabled={!!busy || note === null || note === (order.managerNote ?? '')}
                onClick={() => act('note', { note: noteValue })}
                type="button"
              >
                <Label busy={busy === 'note'} idle="Зберегти нотатку" working="Зберігаємо…" />
              </button>
            </div>
          </section>
        </div>
      </div>

      {!cancelled && !partly && (
        <CancelDialog
          busy={!!busy}
          dialog={cancelDialog}
          onCancel={(reason, comment) => act('cancel', { reason, comment })}
          onRefund={() => {
            cancelDialog.current?.close()
            refundDialog.current?.showModal()
          }}
          order={order}
        />
      )}
      {editable && <EditDialog dialog={editDialog} order={order} />}
      {canRefund && (
        <RefundDialog dialog={refundDialog} onDone={() => window.location.reload()} order={order} />
      )}
    </div>
  )
}
