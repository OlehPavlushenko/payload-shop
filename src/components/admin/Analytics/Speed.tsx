// «Аналітика → Швидкість сайту» (/admin/analytics?view=speed): how fast the shop is for its real visitors —
// the four metrics with a verdict and a chart by day, phones or computers (./SpeedPanel), when it got slower and
// whether an update was near, and every kind of page. Data: lib/speed.server speedReport. Server component.
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { AdminPage } from '@/components/admin/ui/AdminPage'
import { DEVICES, gradeOf, METRIC_KEYS, METRICS, PAGES, speedText } from '@/lib/speed'
import { kyivDate } from '@/lib/admin/format'
import { speedReport, type SpeedReport } from '@/lib/speed.server'

import { Controls } from './Parts'
import { SpeedPanel } from './SpeedPanel'

const TONE = { good: 'is-good', fair: 'is-warn', poor: 'is-bad' } as const

export async function SpeedView({
  props,
  days,
  prevDays,
  period,
  periods,
}: {
  props: AdminViewServerProps
  days: string[]
  prevDays: string[]
  period: string
  periods: { key: string; label: string }[]
}) {
  const report = await speedReport(props.initPageResult.req.payload, days, prevDays)
  return (
    <AdminPage
      actions={<Controls period={period} periods={periods} view="speed" />}
      className="analytics"
      job="analytics"
      props={props}
      subtitle="Справжні відвідувачі вашого сайту. У трьох із чотирьох відвідувань він не повільніший, ніж показано тут"
      title="Аналітика"
    >
      {report.n || report.pages.length ? (
        <>
          <SpeedPanel byDevice={report.byDevice} days={days} releases={report.releases} />
          <Drops drops={report.drops} />
          <Pages pages={report.pages} />
        </>
      ) : (
        <section className="an-card">
          <p className="orders-list__empty">
            Даних ще немає. Вони з’являться, щойно на сайт зайдуть перші відвідувачі.
          </p>
        </section>
      )}
    </AdminPage>
  )
}

function Drops({ drops }: { drops: SpeedReport['drops'] }) {
  return (
    <section className="an-card">
      <header className="an-card__head">
        <div>
          <h2>Просадки</h2>
          <p>Дні, коли сайт став помітно повільнішим, ніж за два тижні до того.</p>
        </div>
      </header>
      {drops.length ? (
        <ul className="an-returns">
          {drops.map((d) => (
            <li key={`${d.metric}${d.page}${d.device}${d.from}`}>
              <span>
                {PAGES[d.page]}, {DEVICES[d.device].toLowerCase()}:{' '}
                {METRICS[d.metric].label.toLowerCase()}
                <small>
                  {d.from === d.to
                    ? kyivDate(d.from, 'long')
                    : `${kyivDate(d.from, 'long')} – ${kyivDate(d.to, 'long')}`}
                  {d.release && ` · перед цим сайт оновили (v${d.release})`}
                </small>
              </span>
              <span>
                <b>
                  {speedText(d.metric, d.before)} → {speedText(d.metric, d.value)}
                </b>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="an-returns__off">За цей період просадок не було.</p>
      )}
    </section>
  )
}

function Pages({ pages }: { pages: SpeedReport['pages'] }) {
  return (
    <section className="an-card an-card--flush">
      <header className="an-card__head">
        <div>
          <h2>Сторінки</h2>
          <p>
            Зелене — добре, помаранчеве — потребує уваги, червоне — повільно. Рахується сторінка, з
            якої почали візит або яку відкрили заново.
          </p>
        </div>
      </header>
      <div className="orders-list__scroll">
        <table className="orders-list__plain an-table an-table--speed">
          <thead>
            <tr>
              <th>Сторінка</th>
              {METRIC_KEYS.map((m) => (
                <th className="is-num" key={m} title={METRICS[m].hint}>
                  {METRICS[m].label}
                </th>
              ))}
              <th className="is-num">Відкриттів</th>
            </tr>
          </thead>
          <tbody>
            {pages.map((p) => (
              <tr className="is-static" key={`${p.page}${p.device}`}>
                <td>
                  {PAGES[p.page]}
                  <small className="an-speed-device">{DEVICES[p.device]}</small>
                </td>
                {METRIC_KEYS.map((m) => {
                  const v = p.values[m].value
                  return (
                    <td className="is-num" key={m}>
                      {v === null ? (
                        <span className="an-muted">—</span>
                      ) : (
                        <span className={`an-pill ${TONE[gradeOf(m, v)]}`}>{speedText(m, v)}</span>
                      )}
                    </td>
                  )
                })}
                <td className="is-num">{p.n.toLocaleString('uk-UA')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
