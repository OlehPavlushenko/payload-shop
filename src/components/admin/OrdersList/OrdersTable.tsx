// The orders list's table (client): rows from the server (OrdersList) with tick boxes; ticked rows get one action
// for all — «Підтвердити», «Створити ТТН» (Nova Poshta, the default weight), «Оплачено», «Наклейки PDF» (one
// file for all) — through POST /api/orders/bulk and GET /api/orders/labels/pdf; the page re-reads afterwards.
// A click on a row opens the order. New orders carry an amber mark on the left; the bulk bar keeps its height
// whether rows are ticked or not (up to 900 px it shows only while rows are ticked, floating at the bottom; a ticked
// card is shaded); an empty tab shows what it would hold. Uses @payloadcms/ui toast and
// next/navigation.
'use client'

import { toast } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'
import { kyivTime, uahExact } from '@/lib/admin/format'
import { paymentLabel, paymentTone, stageLabel, stageTone } from '@/lib/checkout/options'

export type Row = {
  id: number
  number: number
  date: string
  name: string
  phone: string
  channel: string
  campaign: string
  carrier: string
  isNp: boolean
  city: string
  courier: boolean
  free: boolean
  waybill: string
  track: { status: string; stage: string; until: string } | null
  payment: string
  paymentStatus: string
  paymentType: string
  amount: number
  items: number
  status: string
}

const TRACK: Record<string, string> = {
  good: 'good',
  ready: 'warn',
  bad: 'bad',
  way: 'muted',
  new: 'muted',
}

const uah = uahExact
const when = (s: string) => kyivTime(s)

export function OrdersTable({
  rows,
  empty,
}: {
  rows: Row[]
  empty?: { title: string; text: string }
}) {
  const router = useRouter()
  const [picked, setPicked] = useState<Set<number>>(new Set())
  const [busy, setBusy] = useState('')
  const all = rows.length > 0 && picked.size === rows.length
  const toggle = (id: number) =>
    setPicked((s) => {
      const n = new Set(s)
      if (n.has(id)) n.delete(id)
      else n.add(id)
      return n
    })

  async function run(action: string, label: string) {
    setBusy(action)
    try {
      const r = await fetch('/api/orders/bulk', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: [...picked], action }),
      })
      const d = await r.json()
      if (!d.ok) throw new Error(d.message)
      if (d.done) toast.success(`${label}: ${d.done}`)
      for (const f of d.failed ?? []) toast.error(`№${f.number}: ${f.message}`)
      if (!d.done && !d.failed?.length) toast.info('Нічого змінювати не треба')
      setPicked(new Set())
      router.refresh()
    } catch (e) {
      toast.error((e as Error).message || 'Не вдалося')
    } finally {
      setBusy('')
    }
  }

  // Labels exist only for Nova Poshta waybills
  const withLabel = rows.filter((r) => picked.has(r.id) && r.isNp && r.waybill).map((r) => r.id)

  const open = (id: number) => router.push(`/admin/collections/orders/${id}`)

  return (
    <div className="orders-list__card">
      <div
        aria-live="polite"
        className={`orders-list__bulk orders-list__bulk--float ${picked.size ? 'is-on' : ''}`}
      >
        <span>
          {picked.size ? (
            <>
              <b className="orders-list__picked">{picked.size}</b> вибрано
            </>
          ) : (
            'Позначте замовлення, щоб змінити кілька одразу'
          )}
        </span>
        <button
          className="op-btn"
          disabled={!picked.size || !!busy}
          onClick={() => run('confirm', 'Підтверджено')}
          type="button"
        >
          Підтвердити
        </button>
        <button
          className="op-btn"
          disabled={!picked.size || !!busy}
          onClick={() => run('waybill', 'Створено ТТН')}
          type="button"
        >
          <span className="op-swap">
            <span style={busy === 'waybill' ? { visibility: 'hidden' } : undefined}>
              Створити ТТН
            </span>
            <span style={busy === 'waybill' ? undefined : { visibility: 'hidden' }}>
              Створюємо…
            </span>
          </span>
        </button>
        <button
          className="op-btn"
          disabled={!picked.size || !!busy}
          onClick={() => run('paid', 'Позначено оплаченими')}
          type="button"
        >
          Оплачено
        </button>
        <a
          aria-disabled={!withLabel.length}
          className={`op-btn ${withLabel.length ? '' : 'is-disabled'}`}
          href={withLabel.length ? `/api/orders/labels/pdf?ids=${withLabel.join(',')}` : undefined}
          rel="noreferrer"
          target="_blank"
          title={
            picked.size && !withLabel.length
              ? 'Серед вибраних немає замовлень із ТТН Нової Пошти'
              : undefined
          }
        >
          Наклейки PDF
          {withLabel.length && withLabel.length !== picked.size ? ` (${withLabel.length})` : ''}
        </a>
      </div>

      <div className="orders-list__scroll">
        <table className="orders-list__cards orders-list__cards--orders">
          <thead>
            <tr>
              <th>
                <input
                  aria-label="Вибрати всі"
                  checked={all}
                  onChange={() => setPicked(all ? new Set() : new Set(rows.map((r) => r.id)))}
                  type="checkbox"
                />
              </th>
              <th>№ · дата</th>
              <th>Покупець</th>
              <th>Джерело</th>
              <th>Доставка</th>
              <th>Оплата</th>
              <th className="is-num">Сума</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const stage = [stageLabel(r.status), stageTone(r.status)]
              // A cancelled order doesn't wait for money; a cash order's failed card payment was its prepayment
              const paid =
                r.status === 'cancelled' &&
                (r.paymentStatus === 'pending' || r.paymentStatus === 'failed')
                  ? ['Не оплачено', 'muted']
                  : r.paymentType === 'cod' && r.paymentStatus === 'failed'
                    ? ['Передоплата не пройшла', 'bad']
                    : [paymentLabel(r.paymentStatus), paymentTone(r.paymentStatus)]
              return (
                <tr
                  className={[
                    r.status === 'cancelled'
                      ? 'is-cancelled'
                      : r.status === 'processing'
                        ? 'is-new'
                        : '',
                    picked.has(r.id) ? 'is-picked' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  key={r.id}
                  onClick={() => open(r.id)}
                >
                  <td onClick={(e) => e.stopPropagation()}>
                    <input
                      aria-label={`Вибрати №${r.number}`}
                      checked={picked.has(r.id)}
                      onChange={() => toggle(r.id)}
                      type="checkbox"
                    />
                  </td>
                  <td>
                    <span className="orders-list__line">
                      <a
                        className="orders-list__num"
                        href={`/admin/collections/orders/${r.id}`}
                        onClick={(e) => e.stopPropagation()}
                      >
                        №{r.number}
                      </a>
                      <span className={`op-badge op-badge--${stage[1]}`}>{stage[0]}</span>
                    </span>
                    <small>{when(r.date)}</small>
                  </td>
                  <td>
                    <b>{r.name}</b>
                    <small>{r.phone}</small>
                  </td>
                  <td>
                    {r.channel}
                    {r.campaign && <small>{r.campaign}</small>}
                  </td>
                  <td>
                    {r.carrier}
                    <small>
                      {r.city}
                      {r.courier && ' · кур’єр'}
                    </small>
                    {r.free && <small className="is-good">безкоштовна доставка</small>}
                    {r.waybill ? (
                      <span className="orders-list__line">
                        <span className="orders-list__ttn">{r.waybill}</span>
                        {r.track && (
                          <span className={`op-badge op-badge--${TRACK[r.track.stage] ?? 'muted'}`}>
                            {r.track.status}
                          </span>
                        )}
                      </span>
                    ) : (
                      ['processing', 'confirmed'].includes(r.status) && (
                        <span className="op-badge op-badge--warn">
                          {r.isNp ? 'ТТН ще немає' : 'Впишіть ТТН'}
                        </span>
                      )
                    )}
                  </td>
                  <td>
                    {r.payment}
                    <span className={`op-badge op-badge--${paid[1]}`}>{paid[0]}</span>
                  </td>
                  <td className="is-num">
                    <b>{uah(r.amount)}</b>
                    <small>{r.items} шт.</small>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
        {!rows.length && (
          <div className="orders-list__empty">
            <b>{empty?.title ?? 'Тут поки порожньо'}</b>
            {empty?.text && <span>{empty.text}</span>}
          </div>
        )}
      </div>
    </div>
  )
}
