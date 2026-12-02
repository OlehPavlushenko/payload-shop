// The orders list's table (client): rows from the server (OrdersList) with tick boxes; ticked rows get one action
// for all — «Підтвердити», «Створити ТТН» (Nova Poshta, the default weight), «Оплачено», «Наклейки PDF» (one
// file for all) — through POST /api/orders/bulk and GET /api/orders/labels/pdf; the page re-reads afterwards.
// A click on a row opens the order. Uses @payloadcms/ui toast and next/navigation.
'use client'

import { toast } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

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
  amount: number
  items: number
  status: string
}

const STAGES: Record<string, [string, string]> = {
  processing: ['Нове', 'warn'],
  confirmed: ['Підтверджене', 'muted'],
  shipped: ['Відправлене', 'muted'],
  completed: ['Отримане', 'good'],
  cancelled: ['Скасоване', 'bad'],
  refunded: ['Повернене', 'bad'],
}
const PAID: Record<string, [string, string]> = {
  paid: ['Оплачено', 'good'],
  pending: ['Очікує оплати', 'warn'],
  failed: ['Не пройшла', 'bad'],
  cod: ['При отриманні', 'muted'],
  refunded: ['Гроші повернуто', 'muted'],
}
const TRACK: Record<string, string> = { good: 'good', ready: 'warn', bad: 'bad', way: 'muted', new: 'muted' }

const uah = (kop: number) => `${(kop / 100).toLocaleString('uk-UA', { maximumFractionDigits: 2 })} ₴`
const when = (s: string) => new Date(s).toLocaleString('uk-UA', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function OrdersTable({ rows }: { rows: Row[] }) {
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

  const open = (id: number) => router.push(`/admin/collections/orders/${id}`)

  return (
    <div className="orders-list__card">
      <div className={`orders-list__bulk ${picked.size ? 'is-on' : ''}`} aria-live="polite">
        <span>{picked.size ? `Вибрано: ${picked.size}` : 'Позначте замовлення, щоб змінити кілька одразу'}</span>
        <button className="op-btn" disabled={!picked.size || !!busy} onClick={() => run('confirm', 'Підтверджено')} type="button">
          Підтвердити
        </button>
        <button className="op-btn" disabled={!picked.size || !!busy} onClick={() => run('waybill', 'Створено ТТН')} type="button">
          {busy === 'waybill' ? 'Створюємо ТТН…' : 'Створити ТТН'}
        </button>
        <button className="op-btn" disabled={!picked.size || !!busy} onClick={() => run('paid', 'Позначено оплаченими')} type="button">
          Оплачено
        </button>
        <a
          aria-disabled={!picked.size}
          className={`op-btn ${picked.size ? '' : 'is-disabled'}`}
          href={picked.size ? `/api/orders/labels/pdf?ids=${[...picked].join(',')}` : undefined}
          rel="noreferrer"
          target="_blank"
        >
          Наклейки PDF
        </a>
      </div>

      <div className="orders-list__scroll">
        <table>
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
              const stage = STAGES[r.status] ?? [r.status, 'muted']
              const paid = PAID[r.paymentStatus] ?? [r.paymentStatus, 'muted']
              return (
                <tr className={r.status === 'cancelled' ? 'is-cancelled' : ''} key={r.id} onClick={() => open(r.id)}>
                  <td onClick={(e) => e.stopPropagation()}>
                    <input aria-label={`Вибрати №${r.number}`} checked={picked.has(r.id)} onChange={() => toggle(r.id)} type="checkbox" />
                  </td>
                  <td>
                    <a className="orders-list__num" href={`/admin/collections/orders/${r.id}`} onClick={(e) => e.stopPropagation()}>
                      №{r.number}
                    </a>
                    <small>{when(r.date)}</small>
                    <span className={`op-badge op-badge--${stage[1]}`}>{stage[0]}</span>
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
                      <>
                        <span className="orders-list__ttn">{r.waybill}</span>
                        {r.track && <span className={`op-badge op-badge--${TRACK[r.track.stage] ?? 'muted'}`}>{r.track.status}</span>}
                      </>
                    ) : (
                      r.status !== 'cancelled' && <small className="is-warn">{r.isNp ? 'ТТН ще немає' : 'Впишіть ТТН у замовленні'}</small>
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
        {!rows.length && <p className="orders-list__empty">Тут поки порожньо.</p>}
      </div>
    </div>
  )
}
