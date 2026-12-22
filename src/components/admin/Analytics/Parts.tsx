// Pieces of «Аналітика» (./index): the funnel card (visits → paid, the biggest loss in red), where orders came
// from (channels), an insight card (a short product list), a label / value row and «Повернення покупців»
// (lib/returnsStats.server). Server components; styles from ./index.scss.
import Link from 'next/link'
import React from 'react'

import { CHANNELS, type Channel } from '@/lib/attribution'
import { uahWhole } from '@/lib/admin/format'
import type { ReturnsStats } from '@/lib/returnsStats.server'
import type { ProductRow } from './Interactive'

export const pct = (a: number, b: number) => (b ? Math.min(100, Math.round((a / b) * 100)) : 0)
const uah = uahWhole

type Step = { label: string; n: number }

/** «Воронка»: how many people reached each step; `worst` is the step that loses the most. */
export function Funnel({
  funnel,
  worst,
  firstDay,
  fromDay,
}: {
  funnel: Step[]
  worst: number
  firstDay: string | undefined
  fromDay: string
}) {
  return (
    <section className="an-card">
      <header className="an-card__head">
        <div>
          <h2>Воронка</h2>
          <p>Скільки людей дійшло до кожного кроку. Червоним — де губимо найбільше.</p>
        </div>
      </header>
      {funnel[0].n === 0 ? (
        <p className="orders-list__empty">Даних ще немає: лічильники працюють від сьогодні.</p>
      ) : (
        <ol className="an-funnel">
          {funnel.map((f, i) => (
            <li key={f.label}>
              {i > 0 && (
                <small className={i === worst ? 'is-bad' : undefined}>
                  ↓ {pct(f.n, funnel[i - 1].n)}% пройшли далі
                  {i === worst ? ' · найбільша втрата' : ''}
                  {i === funnel.length - 1
                    ? ' · накладений платіж рахується, коли покупець забрав посилку'
                    : ''}
                </small>
              )}
              <div>
                <span>{f.label}</span>
                <em>
                  <i style={{ width: `${Math.max(1.5, pct(f.n, funnel[0].n))}%` }} />
                </em>
                <b>{f.n.toLocaleString('uk-UA')}</b>
              </div>
            </li>
          ))}
        </ol>
      )}
      {firstDay && firstDay > fromDay && (
        <p className="analytics__since">
          Лічильники візитів працюють з{' '}
          {new Date(`${firstDay}T12:00:00`).toLocaleDateString('uk-UA', {
            day: 'numeric',
            month: 'long',
          })}
          .
        </p>
      )}
    </section>
  )
}

/** Channels shown one by one: more would leave the funnel beside them half empty. */
const CHANNELS_SHOWN = 6

/** «Звідки приходять»: orders by channel and their sum. */
export function Channels({
  channels,
  chMax,
}: {
  channels: { key: string; n: number; sum: number }[]
  chMax: number
}) {
  const rest = channels.slice(CHANNELS_SHOWN - 1)
  const shown =
    rest.length > 1
      ? [
          ...channels.slice(0, CHANNELS_SHOWN - 1),
          {
            key: 'rest',
            n: rest.reduce((s, c) => s + c.n, 0),
            sum: rest.reduce((s, c) => s + c.sum, 0),
          },
        ]
      : channels
  return (
    <section className="an-card">
      <header className="an-card__head">
        <div>
          <h2>Звідки приходять</h2>
          <p>Замовлення за каналом і їх сума.</p>
        </div>
      </header>
      {channels.length ? (
        <ul className="an-bars">
          {shown.map((c) => (
            <li key={c.key}>
              <span
                title={
                  c.key === 'rest'
                    ? rest.map((r) => CHANNELS[r.key as Channel] ?? r.key).join(', ')
                    : undefined
                }
              >
                {c.key === 'rest' ? 'Інші канали' : (CHANNELS[c.key as Channel] ?? c.key)}
              </span>
              <span>
                <b>{uah(c.sum)}</b> <small>· {c.n} замовл.</small>
              </span>
              <em>
                <i style={{ width: `${Math.min(100, Math.max(2, (c.sum / chMax) * 100))}%` }} />
              </em>
            </li>
          ))}
        </ul>
      ) : (
        <p className="orders-list__empty">Замовлень за період ще немає.</p>
      )}
    </section>
  )
}

export function Insight({
  title,
  hint,
  rows,
  value,
  empty,
  tone,
}: {
  title: string
  hint: string
  rows: ProductRow[]
  value: (r: ProductRow) => string
  empty: string
  tone: 'bad' | 'warn' | 'good' | 'muted'
}) {
  return (
    <section className={`an-card an-insight is-${tone}`}>
      <h2>{title}</h2>
      <p>{hint}</p>
      {rows.length ? (
        <ol>
          {rows.map((r) => (
            <li key={r.id}>
              <a href={`/admin/collections/products/${r.id}`}>{r.title}</a>
              <small>{value(r)}</small>
            </li>
          ))}
        </ol>
      ) : (
        <p className="an-insight__empty">{empty}</p>
      )}
    </section>
  )
}

function Row({ label, value, note }: { label: string; value: React.ReactNode; note?: string }) {
  return (
    <li>
      <span>{label}</span>
      <span>
        <b>{value}</b>
        {note && <small>{note}</small>}
      </span>
    </li>
  )
}

/** «Повернення покупців»: the shop's own messages and what came back — two cards in the row look. */
export function Returns({ stats: { reorder: r, review: v } }: { stats: ReturnsStats }) {
  const settings = '/admin/globals/checkout-settings'
  const channels = [
    r.byChannel.telegram && `TG ${r.byChannel.telegram}`,
    r.byChannel.sms && `SMS ${r.byChannel.sms}`,
    r.byChannel.email && `e-mail ${r.byChannel.email}`,
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <div className="analytics__row analytics__row--even">
      <section className="an-card">
        <header className="an-card__head">
          <div>
            <h2>Курс закінчується</h2>
            <p>Нагадування купити знову — і скільки людей повернулися за посиланням.</p>
          </div>
        </header>
        {!r.on && !r.sent && !r.back ? (
          <p className="an-returns__off">
            <span>
              Нагадування вимкнені: <Link href={settings}>увімкнути</Link> (Оформлення й доставка →
              Покупцям).
            </span>
          </p>
        ) : (
          <ul className="an-returns">
            <Row label="Надіслано нагадувань" note={channels || undefined} value={r.sent} />
            <Row
              label="Повернулися й замовили"
              note={r.sent ? `${pct(r.back, r.sent)}% нагаданих` : undefined}
              value={r.back}
            />
            <Row label="Сума цих замовлень" value={uah(r.sum)} />
            <Row label="Використали код знижки" value={r.codesUsed} />
          </ul>
        )}
      </section>
      <section className="an-card">
        <header className="an-card__head">
          <div>
            <h2>Відгуки після отримання</h2>
            <p>Прохання оцінити покупку — і скільки відгуків та фото воно дало.</p>
          </div>
        </header>
        {!v.on && !v.asked && !v.reviews ? (
          <p className="an-returns__off">
            <span>
              Прохання вимкнені: <Link href={settings}>увімкнути</Link> (Оформлення й доставка →
              Покупцям).
            </span>
          </p>
        ) : (
          <ul className="an-returns">
            <Row label="Попросили оцінити" value={v.asked} />
            <Row
              label="Залишили відгук"
              note={v.asked ? `${pct(v.reviews, v.asked)}% попрошених` : undefined}
              value={v.reviews}
            />
            <Row label="З фото" value={v.photos} />
            <Row
              label="Подяк за фото надіслано"
              note={v.rewards ? `використали ${v.rewardsUsed}` : undefined}
              value={v.rewards}
            />
          </ul>
        )}
      </section>
    </div>
  )
}

/** «Продажі | Швидкість сайту» and the period, on the right of the title; both stay in the address. */
export function Controls({
  view,
  period,
  periods,
}: {
  view: 'sales' | 'speed'
  period: string
  periods: { key: string; label: string }[]
}) {
  const href = (v: string, p: string) =>
    `/admin/analytics?${v === 'speed' ? 'view=speed&' : ''}period=${p}`
  return (
    <div className="analytics__controls">
      <nav aria-label="Що показати" className="an-seg">
        {(
          [
            ['sales', 'Продажі'],
            ['speed', 'Швидкість сайту'],
          ] as const
        ).map(([key, label]) => (
          <Link
            aria-current={key === view ? 'page' : undefined}
            href={href(key, period)}
            key={key}
            scroll={false}
          >
            {label}
          </Link>
        ))}
      </nav>
      <nav aria-label="Період" className="an-seg">
        {periods.map((p) => (
          <Link
            aria-current={p.key === period ? 'page' : undefined}
            href={href(view, p.key)}
            key={p.key}
            scroll={false}
          >
            {p.label}
          </Link>
        ))}
      </nav>
    </div>
  )
}
