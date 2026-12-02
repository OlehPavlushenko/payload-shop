// The manager's panel on top of an order in the admin (a UI field of the orders collection): where the order is
// (Нове → Підтверджене → Відправлене → Отримане, or cancelled with its reason) and the next step as one button;
// the buyer (call, copy the phone, «не телефонувати», comment, their other orders); the money (payment type and
// status, «Позначити оплаченим», the Checkbox fiscal receipt or «Видати фіскальний чек»); delivery with the Nova Poshta waybill — weight, places, cash on delivery, the
// price beforehand, «Створити ТТН», then the label PDF, where the parcel is, «Видалити ТТН» — or a number typed
// by hand for other carriers and couriers. Talks to /api/orders/:id/manage and /label (collections/Orders/
// endpoints); after an action the page reloads so the form below shows the same data. While it loads, a skeleton
// of the panel's size holds the place (the form below doesn't jump), and buttons keep their width while busy
// («Рахуємо…» in the space of «Розрахувати вартість»). Uses @payloadcms/ui.
'use client'

import { toast, useDocumentInfo } from '@payloadcms/ui'
import React, { useCallback, useEffect, useState } from 'react'

import { CANCEL_REASONS, CARRIERS, ORDER_STAGES, PAYMENTS, type Carrier, type PaymentType } from '@/lib/checkout/options'
import type { Order } from '@/payload-types'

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
  `${((kop ?? 0) / 100).toLocaleString('uk-UA', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ₴`
const stage = (v?: string | null) => ORDER_STAGES.find((s) => s.value === v)
const date = (s?: string | null) =>
  s ? new Date(s).toLocaleString('uk-UA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''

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
  refunded: ['Гроші повернуто', 'muted'],
}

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
  const [reason, setReason] = useState('customer')
  const [cancelling, setCancelling] = useState(false)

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
  const isNp = d?.carrier === 'np' && d.method !== 'courier'
  const cancelled = order.status === 'cancelled' || order.status === 'refunded'
  const parcel = { weight: Number(weight || sender.weight) || 0.5, seats: Number(seats) || 1, cod: cod ?? payType === 'cod' }
  const phone = order.contact?.phone ?? ''

  return (
    <div className="order-panel">
      {/* Stage */}
      <div className="order-panel__head">
        <div>
          <h2 className="order-panel__title">
            Замовлення №{order.orderNumber}
            <span className="order-panel__date">{date(order.createdAt)}</span>
          </h2>
          {cancelled ? (
            <p className="order-panel__cancelled">
              {st?.label}
              {order.cancelReason && ` — ${CANCEL_REASONS.find((r) => r.value === order.cancelReason)?.label}`}
            </p>
          ) : (
            <ol className="order-panel__steps">
              {ORDER_STAGES.filter((s) => !['cancelled', 'refunded'].includes(s.value)).map((s, i, all) => {
                const at = all.findIndex((x) => x.value === order.status)
                return (
                  <li className={i < at ? 'is-done' : i === at ? 'is-current' : ''} key={s.value}>
                    <button
                      disabled={!!busy || i === at}
                      onClick={() => act('stage', { status: s.value })}
                      title={i === at ? s.hint : `Перевести в «${s.label}»`}
                      type="button"
                    >
                      {s.label}
                    </button>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
        <div className="order-panel__actions">
          {next && !cancelled && (
            <button className="op-btn op-btn--primary" disabled={!!busy} onClick={() => act('stage', { status: next.status })} type="button">
              <Label busy={busy === 'stage'} idle={next.label} working="Зачекайте…" />
            </button>
          )}
          {!cancelled &&
            (cancelling ? (
              <span className="order-panel__cancel">
                <select aria-label="Причина скасування" onChange={(e) => setReason(e.target.value)} value={reason}>
                  {CANCEL_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
                <button className="op-btn op-btn--danger" disabled={!!busy} onClick={() => act('cancel', { reason })} type="button">
                  Скасувати
                </button>
                <button className="op-btn op-btn--ghost" onClick={() => setCancelling(false)} type="button">
                  Ні
                </button>
              </span>
            ) : (
              <button className="op-btn op-btn--ghost" onClick={() => setCancelling(true)} type="button">
                Скасувати замовлення
              </button>
            ))}
        </div>
      </div>

      <div className="order-panel__grid">
        {/* Buyer */}
        <section className="op-card">
          <h3>Покупець</h3>
          <p className="op-strong">{order.contact?.fullName}</p>
          {phone && (
            <p className="op-row">
              <a className="op-link" href={`tel:${phone.replace(/\s/g, '')}`}>
                {phone}
              </a>
              <button className="op-mini" onClick={() => navigator.clipboard.writeText(phone).then(() => toast.success('Скопійовано'))} type="button">
                копіювати
              </button>
            </p>
          )}
          {order.customerEmail && <p className="op-muted">{order.customerEmail}</p>}
          {order.contact?.dontCall && <p className="op-badge op-badge--warn">Просить не телефонувати</p>}
          {order.contact?.comment && <p className="op-note">💬 {order.contact.comment}</p>}
          {others.length > 0 && (
            <div className="op-others">
              <p className="op-muted">Інші замовлення цього телефону:</p>
              <ul>
                {others.map((o) => (
                  <li key={o.id}>
                    <a className="op-link" href={`/admin/collections/orders/${o.id}`}>
                      №{o.orderNumber}
                    </a>{' '}
                    · {uah(o.amount)} · {stage(o.status)?.label}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Money */}
        <section className="op-card">
          <h3>Оплата</h3>
          <p className="op-big">{uah(order.amount)}</p>
          {(order.totals?.discount ?? 0) > 0 && (
            <p className="op-muted">
              Товари {uah(order.totals?.subtotal)} − код {order.totals?.discountCode} {uah(order.totals?.discount)}
            </p>
          )}
          <p className="op-row">
            {PAYMENTS[payType]?.label}
            {pay && <span className={`op-badge op-badge--${pay[1]}`}>{pay[0]}</span>}
          </p>
          {order.paymentStatus !== 'paid' && !cancelled && (
            <button className="op-btn" disabled={!!busy} onClick={() => act('paid')} type="button">
              Позначити оплаченим
            </button>
          )}
          {/* The fiscal receipt (Checkbox) */}
          {order.payment?.receiptId ? (
            <p className="op-row">
              <span className="op-badge op-badge--good">Чек{order.payment.receiptFiscalCode ? ` №${order.payment.receiptFiscalCode}` : ''}</span>
              {order.payment.receiptUrl && (
                <a className="op-link" href={order.payment.receiptUrl} rel="noreferrer" target="_blank">
                  відкрити
                </a>
              )}
            </p>
          ) : (
            !cancelled &&
            data.fiscal && (
              <button className="op-btn" disabled={!!busy} onClick={() => act('receipt')} type="button">
                <Label busy={busy === 'receipt'} idle="Видати фіскальний чек" working="Видаємо чек…" />
              </button>
            )
          )}
          {order.payment?.receiptError && !order.payment.receiptId && <p className="op-note">Чек: {order.payment.receiptError}</p>}
        </section>

        {/* Delivery */}
        <section className="op-card op-card--wide">
          <h3>
            Доставка · {CARRIERS[(d?.carrier ?? 'np') as Carrier]?.label}
            {d?.free && <span className="op-badge op-badge--good">безкоштовна</span>}
          </h3>
          <p>{d?.summary}</p>

          {d?.waybill ? (
            <div className="op-ttn">
              <p className="op-row">
                <span className="op-strong">ТТН {d.waybill}</span>
                {track && <span className={`op-badge op-badge--${track.stage === 'good' ? 'good' : track.stage === 'bad' ? 'bad' : track.stage === 'ready' ? 'warn' : 'muted'}`}>{track.status}</span>}
              </p>
              {track?.stage === 'ready' && track.until && <p className="op-muted">Зберігається до {track.until}</p>}
              <p className="op-row">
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
              </p>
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
                <p className="op-row">
                  <button className="op-btn op-btn--ghost" disabled={!!busy} onClick={() => act('quote', parcel, false)} type="button">
                    <Label busy={busy === 'quote'} idle="Розрахувати вартість" working="Рахуємо…" />
                  </button>
                  {price && <span className="op-strong">Доставка: {price}</span>}
                </p>
                <button className="op-btn op-btn--primary" disabled={!!busy} onClick={() => act('waybill', parcel)} type="button">
                  <Label busy={busy === 'waybill'} idle="Створити ТТН" working="Створюємо…" />
                </button>
                <p className="op-muted">
                  {d?.free ? 'Доставку оплачує магазин (безкоштовна доставка).' : 'Доставку оплачує отримувач.'}
                </p>
              </div>
            ) : (
              <p className="op-note">
                Щоб створювати ТТН тут, оберіть відділення відправлення:{' '}
                <a className="op-link" href="/admin/globals/checkout-settings">
                  Оформлення замовлення → Нова Пошта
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
    </div>
  )
}
