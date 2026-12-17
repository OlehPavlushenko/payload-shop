// The order panel's «Доставка» card: the carrier's logo, method and address, then the waybill — the ТТН with its
// tracking status, «Наклейка PDF» (/api/orders/:id/label), «Відстежити» and delete; or, for Nova Poshta without one,
// weight / places / cash on delivery with «Розрахувати вартість» and «Створити ТТН» (or a link to choose the sender
// branch); for other carriers a number typed by hand. Uses lib/checkout/options and ./shared.
'use client'

import React, { useState } from 'react'

import { CARRIERS, METHODS, type Carrier, type PaymentType } from '@/lib/checkout/options'
import { cashDue, waybillBlock } from '@/lib/checkout/stageRules'

import { BranchPicker } from './BranchPicker'
import { copy, Label, TRACK_TONE, uah, type Act, type Data } from './shared'
import { askConfirm } from '@/components/admin/ui/askConfirm'

type Props = Pick<Data, 'order' | 'track' | 'trackUrl' | 'sender'> & {
  busy: string
  act: Act
  price: string
  cancelled: boolean
}

export function TtnCard({ order, track, trackUrl, sender, busy, act, price, cancelled }: Props) {
  const [weight, setWeight] = useState('')
  const [seats, setSeats] = useState('1')
  const [cod, setCod] = useState<boolean | null>(null)
  const [manual, setManual] = useState('')
  const payType = (order.payment?.type ?? 'cod') as PaymentType
  const d = order.delivery
  const carrier = CARRIERS[(d?.carrier ?? 'np') as Carrier]
  const isNp = d?.carrier === 'np' && d.method !== 'courier'
  // A received order needs no ТТН any more
  const closed = cancelled || order.status === 'completed'
  // Paid in advance but no money yet: no ТТН (the server refuses it too)
  const unpaid = waybillBlock(order)
  const parcel = {
    weight: Number(weight || sender.weight) || 0.5,
    seats: Number(seats) || 1,
    cod: cod ?? cashDue(order) > 0,
  }

  return (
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
            <button
              className="op-mini"
              onClick={() => copy(d.waybill ?? '', 'Номер ТТН скопійовано')}
              type="button"
            >
              копіювати
            </button>
            {track && (
              <span className={`op-badge op-badge--${TRACK_TONE[track.stage]}`}>
                {track.status}
              </span>
            )}
          </div>
          {track?.stage === 'ready' && track.until && (
            <p className="op-muted">Зберігається до {track.until}</p>
          )}
          <div className="op-row">
            {d.carrier === 'np' && (
              <a
                className="op-btn"
                href={`/api/orders/${order.id}/label`}
                rel="noreferrer"
                target="_blank"
              >
                Наклейка PDF
              </a>
            )}
            {trackUrl && d.carrier === 'np' && (
              <a className="op-btn op-btn--ghost" href={trackUrl} rel="noreferrer" target="_blank">
                Відстежити
              </a>
            )}
            {order.status !== 'completed' && (
              <button
                className="op-btn op-btn--ghost"
                disabled={!!busy}
                onClick={async () =>
                  (await askConfirm(
                    d.waybillRef
                      ? {
                          title: 'Видалити ТТН у Новій Пошті?',
                          text: 'Накладну буде скасовано в кабінеті Нової Пошти.',
                          ok: 'Видалити ТТН',
                          danger: true,
                        }
                      : { title: 'Прибрати номер ТТН?', ok: 'Прибрати', danger: true },
                  )) && act('deleteWaybill')
                }
                type="button"
              >
                {d.waybillRef ? 'Видалити ТТН' : 'Прибрати номер'}
              </button>
            )}
          </div>
        </div>
      ) : isNp && !closed ? (
        sender.ready && !(d?.cityRef && d?.pointRef) && !unpaid ? (
          // The address was typed by hand: choose it from the directory first (./BranchPicker)
          <BranchPicker act={act} busy={busy} postomat={d?.method === 'postomat'} />
        ) : sender.ready ? (
          <div className="op-ttn">
            <p className="op-muted">Відправляємо з: {sender.place}</p>
            <div className="op-fields">
              <label>
                Вага, кг
                <input
                  inputMode="decimal"
                  onChange={(e) => setWeight(e.target.value)}
                  placeholder={String(sender.weight)}
                  value={weight}
                />
              </label>
              <label>
                Місць
                <input
                  inputMode="numeric"
                  onChange={(e) => setSeats(e.target.value)}
                  value={seats}
                />
              </label>
              <label className="op-check">
                <input
                  checked={parcel.cod}
                  onChange={(e) => setCod(e.target.checked)}
                  type="checkbox"
                />
                Накладений платіж {uah((order.amount ?? 0) - (order.payment?.prepaid ?? 0))}
                {payType === 'cod' &&
                  (order.payment?.prepay ?? 0) > 0 &&
                  !order.payment?.prepaid &&
                  ' (передоплата ще не надійшла)'}
              </label>
            </div>
            <div className="op-row">
              <button
                className="op-btn op-btn--primary"
                disabled={!!busy || !!unpaid}
                onClick={() => act('waybill', parcel)}
                title={unpaid ?? undefined}
                type="button"
              >
                <Label busy={busy === 'waybill'} idle="Створити ТТН" working="Створюємо…" />
              </button>
              <button
                className="op-btn op-btn--ghost"
                disabled={!!busy}
                onClick={() => act('quote', parcel, false)}
                type="button"
              >
                <Label busy={busy === 'quote'} idle="Розрахувати вартість" working="Рахуємо…" />
              </button>
              <span className="op-price">{price ? `Доставка: ${price}` : ''}</span>
            </div>
            {unpaid && <p className="op-note op-note--warn">{unpaid}</p>}
            <p className="op-muted">
              {d?.free
                ? 'Доставку оплачує магазин (безкоштовна доставка).'
                : 'Доставку оплачує отримувач.'}
            </p>
          </div>
        ) : (
          <p className="op-note">
            Щоб створювати ТТН тут, оберіть відділення відправлення:{' '}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- a full load on purpose: leaves the order's form for the settings global */}
            <a className="op-link" href="/admin/globals/checkout-settings">
              Оформлення й доставка → Нова Пошта
            </a>
          </p>
        )
      ) : closed ? (
        <p className="op-muted">
          {cancelled
            ? 'Замовлення скасоване — ТТН не потрібна.'
            : 'Замовлення отримане без ТТН у системі.'}
        </p>
      ) : (
        !cancelled && (
          <div className="op-row">
            <input
              aria-label="Номер ТТН"
              className="op-input"
              onChange={(e) => setManual(e.target.value)}
              placeholder="Номер ТТН"
              value={manual}
            />
            <button
              className="op-btn"
              disabled={!!busy || !manual.trim() || !!unpaid}
              onClick={() =>
                act(
                  'setWaybill',
                  { number: manual },
                  true,
                  'ТТН збережено — замовлення тепер «Відправлене»',
                )
              }
              title={unpaid ?? 'Замовлення стане «Відправлене», покупець отримає лист із номером'}
              type="button"
            >
              Зберегти ТТН
            </button>
          </div>
        )
      )}
    </section>
  )
}
