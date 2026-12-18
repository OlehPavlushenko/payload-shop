// «Хронологія» card of the order panel: what happened to the order, newest first — the time (Kyiv), what
// («Етап: Нове → Підтверджене», «ТТН: 2045…», «Оплата карткою пройшла», «SMS покупцю: відправлено, ТТН»), extra
// lines and who (a staff member, «Нова Пошта», «WayForPay», «Система», «Покупець»). Six at first, «Показати всі (N)»
// opens the rest in place. The list comes with the panel's data (lib/orders/timeline.server). Styles: ./index.scss.
'use client'

import React, { useState } from 'react'

import { kyivTime } from '@/lib/admin/format'
import type { TimelineEvent } from '@/lib/orders/timeline'

const FIRST = 6

export function Timeline({ events }: { events: TimelineEvent[] }) {
  const [all, setAll] = useState(false)
  if (!events.length) return null
  const shown = all ? events : events.slice(0, FIRST)
  return (
    <section className="op-card order-timeline">
      <h3>Хронологія</h3>
      <ol>
        {shown.map((e, i) => (
          <li className={e.tone ? `is-${e.tone}` : undefined} key={`${e.at}-${i}`}>
            <time dateTime={e.at}>{kyivTime(e.at)}</time>
            <div>
              <p className="order-timeline__title">{e.title}</p>
              {e.lines?.map((l, j) => (
                <p className="order-timeline__line" key={j}>
                  {l}
                </p>
              ))}
              {e.who && <p className="op-muted order-timeline__who">{e.who}</p>}
            </div>
          </li>
        ))}
      </ol>
      {events.length > FIRST && (
        <button className="op-link" onClick={() => setAll(!all)} type="button">
          {all ? 'Згорнути' : `Показати всі (${events.length})`}
        </button>
      )}
    </section>
  )
}
