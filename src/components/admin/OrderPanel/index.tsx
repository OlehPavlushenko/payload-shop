// The manager's panel on top of an order in the admin (a UI field of the orders collection), in the look of the
// shop's admin (Analytics, «Незавершені»):
// - header: «Замовлення №…», date and where the buyer came from; the next step as one button and «Скасувати»
//   (a window: the reason as chips, a comment into the manager's note, the goods go back to stock); under it the
//   stage stepper Нове → Підтверджене → Відправлене → Отримане (click a step to move there), or a red line with
//   the cancel reason;
// - left: the goods (photos, options, quantity × price) with the money breakdown (goods, «Більше — вигідніше»,
//   promo code, delivery, total), then delivery: the carrier's logo, the address, and the waybill — the Nova
//   Poshta ТТН with its status, label PDF, tracking, delete; or weight / places / cash on delivery, the price
//   beforehand and «Створити ТТН»; a number typed by hand for other carriers;
// - right: the buyer (call, copy, Viber / Telegram / WhatsApp, e-mail, «Статус у Telegram», «не телефонувати»,
//   comment, other orders of this phone), the payment (sum, method, status, «Позначити оплаченим», the Checkbox
//   receipt, «Повернення коштів» (./RefundDialog) and the refunds made), the manager's note (saved here). A paid
//   card order can't be just cancelled: the cancel window sends to the refund first.
// Talks to /api/orders/:id/manage and /label (collections/Orders/endpoints); after an action the page reloads so
// the form below shows the same data. While it loads a skeleton of the panel's size holds the place, buttons
// keep their width while busy. Uses @payloadcms/ui (toast, useDocumentInfo); styles in ./index.scss.
'use client'

import { toast, useDocumentInfo } from '@payloadcms/ui'
import React, { useCallback, useEffect, useRef, useState } from 'react'

import { CHANNELS, type Channel } from '@/lib/attribution'
import { CANCEL_REASONS, CARRIERS, METHODS, ORDER_STAGES, PAYMENTS, type Carrier, type PaymentType } from '@/lib/checkout/options'
import type { OrderLine } from '@/lib/checkout/placeOrder.server'
import type { Order } from '@/payload-types'

import { RefundDialog } from './RefundDialog'
import './index.scss'

type Track = { status: string; stage: 'new' | 'way' | 'ready' | 'good' | 'bad'; until: string; place: string }
type Data = {
  order: Order
  track: Track | null
  trackUrl: string | null
  others: Pick<Order, 'id' | 'orderNumber' | 'amount' | 'status' | 'createdAt'>[]
  sender: { ready: boolean; place: string; weight: number }
  fiscal: boolean
}

const uah = (kop?: number | null) =>
  `${((kop ?? 0) / 100).toLocaleString('uk-UA', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ₴`
const stage = (v?: string | null) => ORDER_STAGES.find((s) => s.value === v)
const date = (s?: string | null) =>
  s ? new Date(s).toLocaleString('uk-UA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : ''

const STEPS = ORDER_STAGES.filter((s) => !['cancelled', 'refunded', 'partiallyRefunded'].includes(s.value))
const NEXT: Record<string, { status: string; label: string } | undefined> = {
  processing: { status: 'confirmed', label: 'Підтвердити замовлення' },
  confirmed: { status: 'shipped', label: 'Позначити відправленим' },
  shipped: { status: 'completed', label: 'Покупець отримав' },
}
const PAY_STATUS: Record<string, [string, string]> = {
  paid: ['Оплачено', 'good'],
  pending: ['Очікує оплати', 'warn'],
  failed: ['Оплата не пройшла', 'bad'],
  cod: ['При отриманні', 'muted'],
  partiallyRefunded: ['Частково повернуто', 'warn'],
  refunded: ['Гроші повернуто', 'muted'],
}
const TRACK_TONE: Record<Track['stage'], string> = { good: 'good', bad: 'bad', ready: 'warn', way: 'muted', new: 'muted' }

// A button label that keeps its width while busy: both texts share one grid cell, the other one invisible
function Label({ busy, idle, working }: { busy: boolean; idle: React.ReactNode; working: string }) {
  return (
    <span className="op-swap">
      <span aria-hidden={busy || undefined} style={busy ? { visibility: 'hidden' } : undefined}>
        {idle}
      </span>
      <span aria-hidden={!busy || undefined} style={busy ? undefined : { visibility: 'hidden' }}>
        {working}
      </span>
    </span>
  )
}

const copy = (text: string, what = 'Скопійовано') =>
  navigator.clipboard.writeText(text).then(
    () => toast.success(what),
    () => toast.error('Не вдалося скопіювати'),
  )

export const OrderPanel: React.FC = () => {
  const { id } = useDocumentInfo()
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [weight, setWeight] = useState('')
  const [seats, setSeats] = useState('1')
  const [cod, setCod] = useState<boolean | null>(null)
  const [price, setPrice] = useState<string>('')
  const [manual, setManual] = useState('')
  const [note, setNote] = useState<string | null>(null)
  const cancelDialog = useRef<HTMLDialogElement>(null)
  const refundDialog = useRef<HTMLDialogElement>(null)

  const refresh = useCallback(async () => {
    if (!id) return
    try {
      const r = await fetch(`/api/orders/${id}/manage`, { credentials: 'include' })
      const d = await r.json()
      if (!d.ok) throw new Error(d.message)
      setData(d)
      setError('')
    } catch (e) {
      setError((e as Error).message || 'Не вдалося завантажити')
    }
  }, [id])

  useEffect(() => {
    void refresh()
  }, [refresh])

  const act = async (action: string, body: Record<string, unknown> = {}, reload = true) => {
    setBusy(action)
    try {
      const r = await fetch(`/api/orders/${id}/manage`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...body }),
      })
      const d = await r.json()
      if (!d.ok) throw new Error(d.message)
      if (d.quote) {
        setPrice(`${d.quote.cost} ₴${d.quote.codFee ? ` + ${d.quote.codFee} ₴ за повернення грошей` : ''}`)
      }
      if (d.waybill) toast.success(`ТТН ${d.waybill.number} створено`)
      if (reload) window.location.reload()
      return d
    } catch (e) {
      toast.error((e as Error).message || 'Не вдалося')
    } finally {
      setBusy('')
    }
  }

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

  const { order, track, others, sender } = data
  const st = stage(order.status)
  const next = NEXT[order.status ?? '']
  const pay = PAY_STATUS[order.paymentStatus ?? 'pending']
  const payType = (order.payment?.type ?? 'cod') as PaymentType
  const d = order.delivery
  const carrier = CARRIERS[(d?.carrier ?? 'np') as Carrier]
  const isNp = d?.carrier === 'np' && d.method !== 'courier'
  const cancelled = order.status === 'cancelled' || order.status === 'refunded'
  const partly = order.status === 'partiallyRefunded'
  // Money taken (or covered by a certificate / bonuses): a refund, not a plain cancel (lib/checkout/refund.server)
  const canRefund =
    !cancelled && (order.paymentStatus === 'paid' || partly || (order.payment?.type === 'cod' && order.status === 'completed'))
  const refunds = order.refunds ?? []
  const refundedMoney = refunds.reduce((s, r) => s + (r.money ?? 0) + (r.gift ?? 0) + (r.bonus ?? 0), 0)
  const parcel = { weight: Number(weight || sender.weight) || 0.5, seats: Number(seats) || 1, cod: cod ?? payType === 'cod' }
  const phone = order.contact?.phone ?? ''
  const digits = phone.replace(/\D/g, '')
  const lines = (order.lines ?? []) as OrderLine[]
  const t = order.totals ?? {}
  const goods = t.subtotal ?? lines.reduce((s, l) => s + l.price * l.quantity, 0)
  const at = STEPS.findIndex((s) => s.value === order.status)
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
        </div>
        <div className="order-panel__actions">
          {next && !cancelled && (
            <button className="op-btn op-btn--primary op-btn--lg" disabled={!!busy} onClick={() => act('stage', { status: next.status })} type="button">
              <Label busy={busy === 'stage'} idle={next.label} working="Зачекайте…" />
            </button>
          )}
          {canRefund && (
            <button className="op-btn op-btn--ghost op-btn--lg" onClick={() => refundDialog.current?.showModal()} type="button">
              Повернення коштів
            </button>
          )}
          {!cancelled && !partly && (
            <button className="op-btn op-btn--ghost op-btn--lg" onClick={() => cancelDialog.current?.showModal()} type="button">
              Скасувати
            </button>
          )}
        </div>
      </header>

      {cancelled || partly ? (
        <div className={`order-panel__cancelled${partly ? ' is-partly' : ''}`}>
          <b>{st?.label}</b>
          {order.cancelReason && <span>{CANCEL_REASONS.find((r) => r.value === order.cancelReason)?.label}</span>}
        </div>
      ) : (
        <ol className="op-steps">
          {STEPS.map((s, i) => (
            <li className={i < at ? 'is-done' : i === at ? 'is-current' : ''} key={s.value}>
              <button
                disabled={!!busy || i === at}
                onClick={() => act('stage', { status: s.value })}
                title={i === at ? s.hint : `Перевести в «${s.label}»`}
                type="button"
              >
                <span className="op-steps__dot">{i < at ? '✓' : i + 1}</span>
                <span className="op-steps__text">
                  <b>{s.label}</b>
                  <small>{s.hint}</small>
                </span>
              </button>
            </li>
          ))}
        </ol>
      )}

      <div className="order-panel__grid">
        {/* ── Left: goods, delivery ── */}
        <div className="order-panel__col">
          <section className="op-card">
            <h3>
              Товари <span>{lines.reduce((s, l) => s + l.quantity, 0)} шт.</span>
            </h3>
            <ul className="op-lines">
              {lines.map((l, i) => (
                <li key={`${l.product}-${l.variant ?? 0}-${i}`}>
                  <span className="op-lines__img">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {l.image ? <img alt="" loading="lazy" src={l.image} /> : null}
                    {l.quantity > 1 && <em>{l.quantity}</em>}
                  </span>
                  <span className="op-lines__name">
                    <a href={`/admin/collections/products/${l.product}`}>{l.title}</a>
                    {l.options && <small>{l.options}</small>}
                    <small>
                      {l.quantity} × {uah(l.price)}
                    </small>
                  </span>
                  <b>{uah(l.price * l.quantity)}</b>
                </li>
              ))}
            </ul>
            <dl className="op-sum">
              <div>
                <dt>Товари</dt>
                <dd>{uah(goods)}</dd>
              </div>
              {(t.bundleDiscount ?? 0) > 0 && (
                <div>
                  <dt>{t.bundleNote || 'Знижка за набір'}</dt>
                  <dd className="is-minus">−{uah(t.bundleDiscount)}</dd>
                </div>
              )}
              {(t.volumeDiscount ?? 0) > 0 && (
                <div>
                  <dt>Більше — вигідніше</dt>
                  <dd className="is-minus">−{uah(t.volumeDiscount)}</dd>
                </div>
              )}
              {(t.discount ?? 0) > 0 && (
                <div>
                  <dt>
                    Промокод <code>{t.discountCode}</code>
                  </dt>
                  <dd className="is-minus">−{uah(t.discount)}</dd>
                </div>
              )}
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

          <section className="op-card">
            <h3>Доставка</h3>
            <div className="op-carrier">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {carrier?.logo && <img alt="" src={carrier.logo} />}
              <div>
                <b>
                  {carrier?.label} · {METHODS[(d?.method ?? 'warehouse') as keyof typeof METHODS] ?? ''}
                  {d?.free && <span className="op-badge op-badge--good">безкоштовна</span>}
                </b>
                <p>{d?.summary}</p>
              </div>
            </div>

            {d?.waybill ? (
              <div className="op-ttn">
                <div className="op-ttn__head">
                  <span className="op-ttn__label">ТТН</span>
                  <b className="op-ttn__num">{d.waybill}</b>
                  <button className="op-mini" onClick={() => copy(d.waybill ?? '', 'Номер ТТН скопійовано')} type="button">
                    копіювати
                  </button>
                  {track && <span className={`op-badge op-badge--${TRACK_TONE[track.stage]}`}>{track.status}</span>}
                </div>
                {track?.stage === 'ready' && track.until && <p className="op-muted">Зберігається до {track.until}</p>}
                <div className="op-row">
                  {d.carrier === 'np' && (
                    <a className="op-btn" href={`/api/orders/${order.id}/label`} rel="noreferrer" target="_blank">
                      Наклейка PDF
                    </a>
                  )}
                  {data.trackUrl && d.carrier === 'np' && (
                    <a className="op-btn op-btn--ghost" href={data.trackUrl} rel="noreferrer" target="_blank">
                      Відстежити
                    </a>
                  )}
                  <button
                    className="op-btn op-btn--ghost"
                    disabled={!!busy}
                    onClick={() => window.confirm(d.waybillRef ? 'Видалити ТТН у Новій Пошті?' : 'Прибрати номер ТТН?') && act('deleteWaybill')}
                    type="button"
                  >
                    {d.waybillRef ? 'Видалити ТТН' : 'Прибрати номер'}
                  </button>
                </div>
              </div>
            ) : isNp && !cancelled ? (
              sender.ready ? (
                <div className="op-ttn">
                  <p className="op-muted">Відправляємо з: {sender.place}</p>
                  <div className="op-fields">
                    <label>
                      Вага, кг
                      <input inputMode="decimal" onChange={(e) => setWeight(e.target.value)} placeholder={String(sender.weight)} value={weight} />
                    </label>
                    <label>
                      Місць
                      <input inputMode="numeric" onChange={(e) => setSeats(e.target.value)} value={seats} />
                    </label>
                    <label className="op-check">
                      <input checked={parcel.cod} onChange={(e) => setCod(e.target.checked)} type="checkbox" />
                      Накладений платіж {uah(order.amount)}
                    </label>
                  </div>
                  <div className="op-row">
                    <button className="op-btn op-btn--primary" disabled={!!busy} onClick={() => act('waybill', parcel)} type="button">
                      <Label busy={busy === 'waybill'} idle="Створити ТТН" working="Створюємо…" />
                    </button>
                    <button className="op-btn op-btn--ghost" disabled={!!busy} onClick={() => act('quote', parcel, false)} type="button">
                      <Label busy={busy === 'quote'} idle="Розрахувати вартість" working="Рахуємо…" />
                    </button>
                    <span className="op-price">{price ? `Доставка: ${price}` : ''}</span>
                  </div>
                  <p className="op-muted">{d?.free ? 'Доставку оплачує магазин (безкоштовна доставка).' : 'Доставку оплачує отримувач.'}</p>
                </div>
              ) : (
                <p className="op-note">
                  Щоб створювати ТТН тут, оберіть відділення відправлення:{' '}
                  <a className="op-link" href="/admin/globals/checkout-settings">
                    Оформлення й доставка → Нова Пошта
                  </a>
                </p>
              )
            ) : (
              !cancelled && (
                <div className="op-row">
                  <input aria-label="Номер ТТН" className="op-input" onChange={(e) => setManual(e.target.value)} placeholder="Номер ТТН" value={manual} />
                  <button className="op-btn" disabled={!!busy || !manual.trim()} onClick={() => act('setWaybill', { number: manual })} type="button">
                    Зберегти ТТН
                  </button>
                </div>
              )
            )}
          </section>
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
                  <button className="op-mini" onClick={() => copy(phone, 'Номер скопійовано')} type="button">
                    копіювати
                  </button>
                </div>
                <div className="op-row op-row--tight">
                  <a className="op-chip" href={`viber://chat?number=%2B${digits}`}>
                    Viber
                  </a>
                  <a className="op-chip" href={`https://t.me/+${digits}`} rel="noopener noreferrer" target="_blank">
                    Telegram
                  </a>
                  <a className="op-chip" href={`https://wa.me/${digits}`} rel="noopener noreferrer" target="_blank">
                    WhatsApp
                  </a>
                </div>
              </>
            )}
            <div className="op-row op-row--tight">
              {order.contact?.telegramChat && <span className="op-badge op-badge--good">Отримує статус у Telegram</span>}
              {order.contact?.dontCall && <span className="op-badge op-badge--warn">Просить не телефонувати</span>}
            </div>
            {order.contact?.comment && <blockquote className="op-quote">{order.contact.comment}</blockquote>}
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

          <section className="op-card">
            <h3>Оплата</h3>
            <p className="op-big">{uah(order.amount)}</p>
            <div className="op-row">
              <span>{PAYMENTS[payType]?.label}</span>
              {pay && <span className={`op-badge op-badge--${pay[1]}`}>{pay[0]}</span>}
            </div>
            <div className="op-row">
              {!['paid', 'partiallyRefunded', 'refunded'].includes(order.paymentStatus ?? '') && !cancelled && (
                <button className="op-btn" disabled={!!busy} onClick={() => act('paid')} type="button">
                  <Label busy={busy === 'paid'} idle="Позначити оплаченим" working="Зачекайте…" />
                </button>
              )}
              {order.payment?.receiptId ? (
                <span className="op-row op-row--tight">
                  <span className="op-badge op-badge--good">Чек{order.payment.receiptFiscalCode ? ` №${order.payment.receiptFiscalCode}` : ''}</span>
                  {order.payment.receiptUrl && (
                    <a className="op-link" href={order.payment.receiptUrl} rel="noreferrer" target="_blank">
                      відкрити
                    </a>
                  )}
                </span>
              ) : (
                !cancelled &&
                data.fiscal && (
                  <button className="op-btn" disabled={!!busy} onClick={() => act('receipt')} type="button">
                    <Label busy={busy === 'receipt'} idle="Видати фіскальний чек" working="Видаємо чек…" />
                  </button>
                )
              )}
            </div>
            {order.payment?.receiptError && !order.payment.receiptId && <p className="op-note">Чек: {order.payment.receiptError}</p>}
            {refunds.length > 0 && (
              <ul className="op-refunds">
                {refunds.map((r) => (
                  <li key={r.id ?? r.at}>
                    <span>
                      <b>Повернення {uah((r.money ?? 0) + (r.gift ?? 0) + (r.bonus ?? 0))}</b>
                      <small>
                        {date(r.at)}
                        {r.by ? ` · ${r.by}` : ''}
                        {r.method === 'card' ? ' · на картку' : r.method === 'transfer' ? ' · переказом' : r.method === 'cash' ? ' · готівкою' : ''}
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
          paidByCard={order.paymentStatus === 'paid' && payType === 'card'}
        />
      )}
      {canRefund && <RefundDialog dialog={refundDialog} onDone={() => window.location.reload()} order={order} />}
    </div>
  )
}

// «Скасувати замовлення»: the reason (chips), a comment for the note, what happens; native <dialog>
function CancelDialog({
  dialog,
  busy,
  onCancel,
  onRefund,
  paidByCard,
}: {
  dialog: React.RefObject<HTMLDialogElement | null>
  busy: boolean
  onCancel: (reason: string, comment: string) => void
  onRefund: () => void
  paidByCard: boolean
}) {
  const [reason, setReason] = useState('')
  const [comment, setComment] = useState('')
  const close = () => dialog.current?.close()
  return (
    <dialog aria-label="Скасувати замовлення" className="op-dialog" onClick={(e) => e.target === e.currentTarget && close()} ref={dialog}>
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
              <button aria-pressed={reason === r.value} className={`op-chip${reason === r.value ? ' is-on' : ''}`} key={r.value} onClick={() => setReason(r.value)} type="button">
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <input aria-label="Коментар" className="op-input op-input--wide" onChange={(e) => setComment(e.target.value)} placeholder="Коментар (піде в нотатку менеджера)" value={comment} />
        {paidByCard ? (
          <p className="op-note op-note--warn">
            Замовлення вже оплачене карткою. Спочатку поверніть кошти — повернення запише суму, відправить її через WayForPay і видасть чек повернення.
          </p>
        ) : (
          <p className="op-note">Товари повернуться на склад. Покупець, підписаний на статус у Telegram, отримає повідомлення про скасування.</p>
        )}
        <div className="op-row op-dialog__foot">
          <button className="op-btn op-btn--ghost" onClick={close} type="button">
            Не скасовувати
          </button>
          {paidByCard ? (
            <button className="op-btn op-btn--danger" onClick={onRefund} type="button">
              Спочатку повернути кошти
            </button>
          ) : (
            <button className="op-btn op-btn--danger" disabled={busy || !reason} onClick={() => onCancel(reason, comment)} type="button">
              <Label busy={busy} idle="Скасувати замовлення" working="Скасовуємо…" />
            </button>
          )}
        </div>
      </div>
    </dialog>
  )
}
