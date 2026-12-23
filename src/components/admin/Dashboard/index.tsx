// The admin home («Головна», admin.components.views.dashboard, server component): what a shop manager needs every morning, from the orders
// and products in the database — first, while anything is missing, «Готовність до продажів» (SetupChecklist);
// - «Потребує уваги»: new orders to call and confirm, declined card payments, bank transfers not received,
//   confirmed orders without a waybill, parcels waiting at the branch, products running out; each opens the list
//   (parcels on the way and unfinished checkouts are grey and not counted in «N справ чекають на вас»);
// - the period (сьогодні / 7 / 30 / 90 днів, ?period=): revenue, orders, average order, paid share, each against
//   the period before («—» when that period had nothing), and revenue by day (bars; the period before as a faint
//   line; dates «10 груд.» via lib/admin/format);
// - the latest orders, best sellers, payment types and cities, and channels (where buyers came from, lib/attribution).
// Cancelled orders don't count. While the shop is closed or in «Режим демо» («Доступ до магазину») a banner on top links to the setting.
// By role (access/roles): a tester goes to «Зауваження»; a content manager gets ./ContentHome instead (no orders or money); the setup checklist and
// the «closed» banner are the owner's. The numbers come from ./data.server; this file draws them (lib/checkout/options, next/link; ./index.scss).
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { Payload } from 'payload'
import React from 'react'

import {
  CARRIERS,
  stageLabel,
  stageTone,
  PAYMENTS,
  type Carrier,
  type PaymentType,
} from '@/lib/checkout/options'

import { CHANNELS, type Channel } from '@/lib/attribution'
import { pluralUk } from '@/lib/plural'

import { can } from '@/access/roles'

import { ContentHome } from './ContentHome'
import { loadDashboard, PERIODS } from './data.server'
import { guestMode } from '@/lib/guest'
import { SetupChecklist } from './SetupChecklist'
import './index.scss'
import { kyivDate, kyivTime, uahWhole } from '@/lib/admin/format'
import { LOW_STOCK } from '@/lib/stock'

const uah = uahWhole
// Change against the period before; null when that period had nothing (a percentage of zero means nothing → «—»)
const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : a ? null : 0)

type Props = {
  payload: Payload
  searchParams?: Record<string, string | string[] | undefined>
  user?: { name?: string | null; roles?: string[] | null } | null
}

export async function Dashboard({ payload, searchParams, user }: Props) {
  // A tester's home is their remarks
  if (!can(user, 'orders') && !can(user, 'content')) redirect('/admin/remarks')
  if (!can(user, 'orders')) return <ContentHome name={user?.name} payload={payload} />
  const owner = can(user, 'owner')
  const {
    refused,
    refusalShare,
    avg,
    channelList,
    cityList,
    days,
    inCur,
    inPrev,
    low,
    max,
    paidShare,
    pays,
    period,
    prevAvg,
    prevRevenue,
    prevSeries,
    recent,
    revenue,
    series,
    tasks,
    topList,
    urgent,
  } = await loadDashboard(payload, String(searchParams?.period ?? '7'))

  const access = owner
    ? ((await payload
        .findGlobal({ slug: 'store-access', depth: 0, overrideAccess: true })
        .catch(() => null)) as {
        closed?: boolean | null
        hideFromSearch?: boolean | null
      } | null)
    : null
  const closed = !!access?.closed
  const demo = !closed && !!access?.hideFromSearch && !guestMode()

  return (
    <div className="shop-dash">
      <header className="shop-dash__head">
        <div>
          <h1>Головна</h1>
          <p className="shop-dash__sub">
            {urgent
              ? `${urgent} ${pluralUk(urgent, ['справа чекає', 'справи чекають', 'справ чекають'])} на вас`
              : 'Усе оброблено — нових справ немає'}
          </p>
        </div>
        <nav aria-label="Період" className="shop-dash__periods">
          {PERIODS.map((p) => (
            <a
              aria-current={p.key === period.key ? 'true' : undefined}
              href={`/admin?period=${p.key}`}
              key={p.key}
            >
              {p.label}
            </a>
          ))}
        </nav>
      </header>

      {closed && (
        <Link className="shop-dash__closed" href="/admin/globals/store-access">
          <b>Магазин закритий для покупців</b>
          <span>Вони бачать сторінку «Скоро відкриття». Ви бачите сайт як адміністратор.</span>
          <em>Відкрити магазин →</em>
        </Link>
      )}
      {demo && (
        <Link className="shop-dash__closed" href="/admin/globals/store-access">
          <b>Режим демо: сайт прихований від пошукових систем</b>
          <span>
            Покупці за посиланням бачать магазин і можуть замовляти, але Google його не показує.
          </span>
          <em>Вимкнути в день запуску →</em>
        </Link>
      )}

      {owner && !guestMode() && <SetupChecklist payload={payload} />}

      <section className="shop-dash__tasks" aria-label="Потребує уваги">
        {tasks.map((t) => (
          <a
            className={`shop-dash__task ${t.n ? `is-${t.tone}` : 'is-zero'}`}
            href={t.href}
            key={t.label}
          >
            <b>{t.n}</b>
            <span>{t.label}</span>
          </a>
        ))}
        <div
          className={`shop-dash__task ${low.docs.length ? 'is-warn' : 'is-zero'} shop-dash__task--stock`}
        >
          <b>{low.totalDocs}</b>
          <span>
            Закінчуються (≤ {LOW_STOCK} шт.)
            {low.docs.length > 0 && (
              <small>
                {low.docs.map((p, i) => (
                  <React.Fragment key={p.id}>
                    {i > 0 && ' · '}
                    <a href={`/admin/collections/products/${p.id}`}>
                      {p.title}
                      {'\u00a0—\u00a0'}
                      {p.inventory ?? 0}
                    </a>
                  </React.Fragment>
                ))}
              </small>
            )}
          </span>
        </div>
      </section>

      <section className="shop-dash__kpis" aria-label="Показники">
        <Kpi delta={pct(revenue, prevRevenue)} label="Виручка" value={uah(revenue)} />
        <Kpi
          delta={pct(inCur.length, inPrev.length)}
          label="Замовлення"
          value={String(inCur.length)}
        />
        <Kpi delta={pct(avg, prevAvg)} label="Середній чек" value={uah(avg)} />
        <Kpi
          hint="Оплачені карткою чи переказом і накладені, які покупець уже забрав"
          label="Гроші вже отримано"
          value={`${paidShare}%`}
        />
        {/* Shown once some cash-on-delivery parcel of the period was received or left at the post office */}
        {refusalShare !== null && (
          <Kpi
            hint={
              refused
                ? `${refused} не забрали. Захист — у «Оформлення замовлення» → «Накладений платіж»`
                : 'Жодної відмови за період'
            }
            label="Відмови від накладеного"
            value={`${refusalShare}%`}
          />
        )}
      </section>

      <div className="shop-dash__row">
        <section className="shop-dash__card shop-dash__chart">
          <h2>
            Виручка по днях <span>· пунктир — попередні {period.days} дн.</span>
          </h2>
          {period.days === 1 ? (
            <p className="shop-dash__empty">Оберіть 7 днів або більше, щоб побачити графік.</p>
          ) : (
            <svg
              aria-label="Виручка по днях"
              preserveAspectRatio="none"
              role="img"
              viewBox={`0 0 ${days.length * 10} 100`}
            >
              {series.map((v, i) => (
                <rect
                  height={(v / max) * 92}
                  key={i}
                  width="7"
                  x={i * 10 + 1.5}
                  y={100 - (v / max) * 92}
                >
                  <title>{`${kyivDate(days[i])}: ${uah(v)}`}</title>
                </rect>
              ))}
              <polyline
                fill="none"
                points={prevSeries.map((v, i) => `${i * 10 + 5},${100 - (v / max) * 92}`).join(' ')}
                strokeDasharray="3 3"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          )}
          {period.days > 1 && (
            <div className="shop-dash__axis">
              <span>{kyivDate(days[0])}</span>
              <span>{kyivDate(days[days.length - 1])}</span>
            </div>
          )}
        </section>

        <section className="shop-dash__card">
          <h2>Хіти за період</h2>
          {topList.length ? (
            <ol className="shop-dash__list">
              {topList.map((t) => (
                <li key={t.title}>
                  <span>{t.title}</span>
                  <b>{t.qty} шт.</b>
                </li>
              ))}
            </ol>
          ) : (
            <p className="shop-dash__empty">Ще немає продажів за цей період.</p>
          )}
        </section>
      </div>

      <div className="shop-dash__row">
        <section className="shop-dash__card shop-dash__recent">
          <h2>
            Останні замовлення <Link href="/admin/collections/orders">усі →</Link>
          </h2>
          {recent.docs.length ? (
            <table>
              <tbody>
                {recent.docs.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <a href={`/admin/collections/orders/${o.id}`}>№{o.orderNumber}</a>
                    </td>
                    <td>{o.contact?.fullName}</td>
                    <td className="shop-dash__muted">
                      {CARRIERS[(o.delivery?.carrier ?? 'np') as Carrier]?.label}
                    </td>
                    <td className="shop-dash__num">{uah(o.amount ?? 0)}</td>
                    <td>
                      <span className={`op-badge op-badge--${stageTone(o.status)}`}>
                        {stageLabel(o.status)}
                      </span>
                    </td>
                    <td className="shop-dash__muted">{kyivTime(o.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="shop-dash__empty">Замовлень ще немає.</p>
          )}
        </section>

        <section className="shop-dash__card">
          <h2>Оплата і міста</h2>
          <ul className="shop-dash__bars">
            {[...pays.entries()].map(([k, n]) => (
              <li key={k}>
                <span>{PAYMENTS[k as PaymentType]?.label ?? k}</span>
                <i style={{ width: `${(n / Math.max(1, inCur.length)) * 100}%` }} />
                <b>{n}</b>
              </li>
            ))}
          </ul>
          <ol className="shop-dash__list">
            {cityList.map(([c, n]) => (
              <li key={c}>
                <span>{c}</span>
                <b>{n}</b>
              </li>
            ))}
          </ol>
          {!inCur.length && <p className="shop-dash__empty">Немає даних за період.</p>}
        </section>
      </div>

      <section className="shop-dash__card">
        <h2>
          Канали{' '}
          <span>
            · звідки приходять покупці
            <span className="shop-dash__wide"> (UTM, реклама, переходи)</span>
          </span>
        </h2>
        {channelList.length ? (
          <ul className="shop-dash__channels">
            {channelList.map((c) => (
              <li key={c.key}>
                <div>
                  <b>{CHANNELS[c.key as Channel] ?? c.key}</b>
                  <b>{uah(c.sum)}</b>
                </div>
                <i style={{ width: `${(c.sum / Math.max(1, channelList[0].sum)) * 100}%` }} />
                <small>
                  {c.n} {pluralUk(c.n, ['замовлення', 'замовлення', 'замовлень'])} ·{' '}
                  {revenue ? Math.round((c.sum / revenue) * 100) : 0}% виручки · сер. чек{' '}
                  {uah(c.sum / c.n)}
                </small>
              </li>
            ))}
          </ul>
        ) : (
          <p className="shop-dash__empty">Немає замовлень за період.</p>
        )}
      </section>
    </div>
  )
}

function Kpi({
  label,
  value,
  delta,
  hint,
}: {
  label: string
  value: string
  delta?: number | null
  hint?: string
}) {
  return (
    <div className="shop-dash__kpi" title={hint}>
      <span>{label}</span>
      <b>{value}</b>
      {hint && delta === undefined && <small>{hint}</small>}
      {delta === null && (
        <small title="У попередньому періоді було 0 — відсоток не має сенсу">
          — до попереднього
        </small>
      )}
      {delta !== undefined && delta !== null && (
        <small className={delta > 0 ? 'is-up' : delta < 0 ? 'is-down' : ''}>
          {delta > 0 ? '▲' : delta < 0 ? '▼' : '•'} {Math.abs(delta)}%
          <span className="shop-dash__wide"> до попереднього</span>
        </small>
      )}
    </div>
  )
}
