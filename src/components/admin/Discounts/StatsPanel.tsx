// «Результати» tab of a discount (docs/DISCOUNTS.md §6.3) for 30 / 90 / 365 days: orders with it, revenue (goods
// after discounts, minus refunds; cancelled aside), what the discount cost, the average order with it against orders
// without any discount, and the share of buyers' first orders. Reads GET /api/discounts/stats (lib/discounts/
// adminEndpoints; shared with the list's StatsCell through ./useStats). Uses @payloadcms/ui useDocumentInfo, formatUAH.
'use client'

import { useDocumentInfo } from '@payloadcms/ui'
import React, { useState } from 'react'

import { formatUAH } from '@/lib/currency'

import { useStats } from './useStats'
import './index.scss'

const PERIODS = [30, 90, 365]

export const StatsPanel: React.FC = () => {
  const { id } = useDocumentInfo()
  const [days, setDays] = useState(90)
  const data = useStats(days)
  if (!id)
    return <p className="dsc-note">Результати з’являться після перших замовлень зі знижкою.</p>
  const s = data?.stats[Number(id)]
  const diff = s && s.aovWithout ? Math.round(((s.aov - s.aovWithout) / s.aovWithout) * 100) : null

  return (
    <div className="dsc-panel">
      <div className="dsc-periods" role="tablist">
        {PERIODS.map((p) => (
          <button
            aria-selected={days === p}
            className={days === p ? 'is-on' : ''}
            key={p}
            onClick={() => setDays(p)}
            role="tab"
            type="button"
          >
            {p} днів
          </button>
        ))}
      </div>
      <div className="dsc-stats dsc-stats--wide">
        <div>
          <span>Використань</span>
          <b>{data ? (s?.uses ?? 0) : '…'}</b>
        </div>
        <div>
          <span>Виручка</span>
          <b>{data ? formatUAH(s?.revenue ?? 0) : '…'}</b>
        </div>
        <div>
          <span>Вартість знижки</span>
          <b>{data ? formatUAH(s?.cost ?? 0) : '…'}</b>
        </div>
        <div>
          <span>Середній чек</span>
          <b>{data ? (s ? formatUAH(s.aov) : '—') : '…'}</b>
          {s && data?.aovWithout ? (
            <small>
              без знижок {formatUAH(data.aovWithout)}
              {diff !== null && (
                <em className={diff >= 0 ? 'is-up' : 'is-down'}>
                  {' '}
                  {diff >= 0 ? '+' : ''}
                  {diff}%
                </em>
              )}
            </small>
          ) : null}
        </div>
        <div>
          <span>Нові покупці</span>
          <b>{data ? (s ? `${Math.round(s.newShare * 100)}%` : '—') : '…'}</b>
        </div>
      </div>
      <p className="dsc-note">
        Без скасованих замовлень; повернення віднімаються з виручки. Безкоштовна доставка рахується
        як використання без суми.
      </p>
    </div>
  )
}
