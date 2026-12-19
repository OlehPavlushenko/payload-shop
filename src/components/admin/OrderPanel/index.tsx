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
// action the page reloads so the form below shows the same data), ./StageBar, ./GoodsCard, ./BuyerCard, ./TtnCard, ./PaymentCard,
// ./CancelDialog, ./RefundDialog, ./shared. While it loads a skeleton of the panel's size holds the place, buttons
// keep their width while busy. «Пакувальний лист» (goods card) and «Надрукувати листівку» (the gift note) print
// through ./print. Uses @payloadcms/ui useDocumentInfo; styles in ./index.scss.
'use client'

import { useDocumentInfo } from '@payloadcms/ui'
import React, { useEffect, useRef, useState } from 'react'

import { CHANNELS, type Channel } from '@/lib/attribution'

import { CancelDialog } from './CancelDialog'
import { Timeline } from './Timeline'
import { EditDialog } from './EditDialog'
import { BuyerCard } from './BuyerCard'
import { GoodsCard } from './GoodsCard'
import { PaymentCard } from './PaymentCard'
import { RefundDialog } from './RefundDialog'
import { date, Label, stage } from './shared'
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
  const channel = CHANNELS[(order.source?.channel ?? 'direct') as Channel]
  const noteValue = note ?? order.managerNote ?? ''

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
          <GoodsCard
            editable={editable}
            onEdit={() => editDialog.current?.showModal()}
            order={order}
            subs={data.subs}
          />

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
          <BuyerCard order={order} others={others} />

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
