// The admin home («Головна», admin.components.views.dashboard, server component): what a shop manager needs every morning, from the orders
// and products in the database — first, while anything is missing, «Готовність до продажів» (SetupChecklist);
// - «Потребує уваги»: new orders to call and confirm, declined card payments, bank transfers not received,
//   confirmed orders without a waybill, parcels waiting at the branch, products running out; each opens the list;
// - the period (сьогодні / 7 / 30 / 90 днів, ?period=): revenue, orders, average order, paid share, each against
//   the period before, and revenue by day (bars; the period before as a faint line);
// - the latest orders, best sellers, payment types and cities, and channels (where buyers came from, lib/attribution).
// Cancelled orders don't count. While the shop is closed («Доступ до магазину») a banner on top links to the setting.
// By role (access/roles): a content manager gets ./ContentHome instead (no orders or money); the setup checklist and
// the «closed» banner are the owner's. Uses the Payload Local API, lib/checkout/options and next/link; styles in ./index.scss.
import Link from 'next/link'
import type { Payload } from 'payload'
import React from 'react'

import {
  CARRIERS,
  ORDER_STAGES,
  PAYMENTS,
  type Carrier,
  type PaymentType,
} from '@/lib/checkout/options'
import type { OrderLine } from '@/lib/checkout/placeOrder.server'
import type { Order } from '@/payload-types'

import { CHANNELS, type Channel } from '@/lib/attribution'
import { pluralUk } from '@/lib/plural'
import { recoveryCount } from '@/lib/checkout/drafts.server'

import { can } from '@/access/roles'

import { ContentHome } from './ContentHome'
import { SetupChecklist } from './SetupChecklist'
import './index.scss'
import { refundedSum } from '@/lib/checkout/refund.server'

const PERIODS = [
  { key: '1', label: 'Сьогодні', days: 1 },
  { key: '7', label: '7 днів', days: 7 },
  { key: '30', label: '30 днів', days: 30 },
  { key: '90', label: '90 днів', days: 90 },
]
const LOW_STOCK = 5

const uah = (kop: number) => `${Math.round(kop / 100).toLocaleString('uk-UA')} ₴`
const pct = (a: number, b: number) => (b ? Math.round(((a - b) / b) * 100) : a ? 100 : 0)
const dayKey = (d: Date) => d.toLocaleDateString('sv-SE', { timeZone: 'Europe/Kyiv' })
const ordersLink = (conds: Record<string, string>) => {
  const q = Object.entries(conds)
    .map(([k, v], i) => `where[or][0][and][${i}]${k}=${encodeURIComponent(v)}`)
    .join('&')
  return `/admin/collections/orders?${q}`
}

type Props = {
  payload: Payload
  searchParams?: Record<string, string | string[] | undefined>
  user?: { name?: string | null; roles?: string[] | null } | null
}

export async function Dashboard({ payload, searchParams, user }: Props) {
  if (!can(user, 'orders')) return <ContentHome name={user?.name} payload={payload} />
  const owner = can(user, 'owner')
  const key = String(searchParams?.period ?? '7')
  const period = PERIODS.find((p) => p.key === key) ?? PERIODS[1]

  // Kyiv midnight of the first day of the period
  const now = new Date()
  const startOfToday = new Date(`${dayKey(now)}T00:00:00+02:00`)
  const from = new Date(startOfToday.getTime() - (period.days - 1) * 86400_000)
  const prevFrom = new Date(from.getTime() - period.days * 86400_000)

  const [{ docs }, attention, low, recent] = await Promise.all([
    payload.find({
      collection: 'orders',
      where: { createdAt: { greater_than_equal: prevFrom.toISOString() } },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: {
        amount: true,
        status: true,
        paymentStatus: true,
        payment: true,
        delivery: true,
        lines: true,
        source: true,
        createdAt: true,
        refunds: true,
      },
    }),
    Promise.all([
      payload.count({
        collection: 'orders',
        overrideAccess: true,
        where: { status: { equals: 'processing' } },
      }),
      payload.count({
        collection: 'orders',
        overrideAccess: true,
        where: {
          and: [
            { paymentStatus: { equals: 'failed' } },
            { status: { not_in: ['cancelled', 'refunded'] } },
          ],
        },
      }),
      payload.count({
        collection: 'orders',
        overrideAccess: true,
        where: {
          and: [
            { 'payment.type': { equals: 'bank' } },
            { paymentStatus: { equals: 'pending' } },
            { status: { not_in: ['cancelled', 'refunded'] } },
          ],
        },
      }),
      payload.count({
        collection: 'orders',
        overrideAccess: true,
        where: {
          and: [
            { status: { equals: 'confirmed' } },
            {
              or: [
                { 'delivery.waybill': { exists: false } },
                { 'delivery.waybill': { equals: '' } },
              ],
            },
          ],
        },
      }),
      payload.count({
        collection: 'orders',
        overrideAccess: true,
        where: { status: { equals: 'shipped' } },
      }),
    ]),
    payload.find({
      collection: 'products',
      where: {
        and: [
          { enableVariants: { not_equals: true } },
          { inventory: { less_than_equal: LOW_STOCK } },
          { _status: { equals: 'published' } },
        ],
      },
      sort: 'inventory',
      limit: 6,
      depth: 0,
      overrideAccess: true,
      select: { title: true, inventory: true },
    }),
    payload.find({
      collection: 'orders',
      sort: '-createdAt',
      limit: 8,
      depth: 0,
      overrideAccess: true,
      select: {
        orderNumber: true,
        amount: true,
        status: true,
        paymentStatus: true,
        contact: true,
        delivery: true,
        createdAt: true,
      },
    }),
  ])
  const [isNew, failed, bank, noWaybill, shipped] = attention.map((c) => c.totalDocs)
  const waiting = await recoveryCount(payload)
  const { totalDocs: pendingReviews } = await payload.count({
    collection: 'reviews',
    overrideAccess: true,
    where: { status: { equals: 'pending' } },
  })

  const live = (o: Pick<Order, 'status'>) => o.status !== 'cancelled' && o.status !== 'refunded'
  const inCur = docs.filter((o) => new Date(o.createdAt) >= from && live(o))
  const inPrev = docs.filter((o) => new Date(o.createdAt) < from && live(o))
  // What the shop kept: the paid sum minus refunded money (lib/checkout/refund.server)
  const net = (o: (typeof docs)[number]) => (o.amount ?? 0) - refundedSum(o)
  const sum = (list: typeof docs) => list.reduce((s, o) => s + net(o), 0)
  const revenue = sum(inCur)
  const prevRevenue = sum(inPrev)
  const avg = inCur.length ? revenue / inCur.length : 0
  const prevAvg = inPrev.length ? prevRevenue / inPrev.length : 0
  const paidShare = inCur.length
    ? Math.round((inCur.filter((o) => o.paymentStatus === 'paid').length / inCur.length) * 100)
    : 0

  // Revenue by day (bars) and the period before (line)
  const days = Array.from({ length: period.days }, (_, i) =>
    dayKey(new Date(from.getTime() + i * 86400_000 + 3600_000)),
  )
  const byDay = (list: typeof docs, shift: number) => {
    const m = new Map<string, number>()
    for (const o of list) {
      const k = dayKey(new Date(new Date(o.createdAt).getTime() + shift))
      m.set(k, (m.get(k) ?? 0) + net(o))
    }
    return days.map((d) => m.get(d) ?? 0)
  }
  const series = byDay(inCur, 0)
  const prevSeries = byDay(inPrev, period.days * 86400_000)
  const max = Math.max(1, ...series, ...prevSeries)

  // Best sellers, payments, cities
  const top = new Map<string, { title: string; qty: number; sum: number }>()
  const pays = new Map<string, number>()
  const cities = new Map<string, number>()
  for (const o of inCur) {
    for (const l of (o.lines ?? []) as OrderLine[]) {
      const k = `${l.product}:${l.variant ?? ''}`
      const t = top.get(k) ?? {
        title: l.options ? `${l.title} (${l.options})` : l.title,
        qty: 0,
        sum: 0,
      }
      t.qty += l.quantity
      t.sum += l.price * l.quantity
      top.set(k, t)
    }
    const p = o.payment?.type ?? 'cod'
    pays.set(p, (pays.get(p) ?? 0) + 1)
    const c = (o.delivery?.city ?? '')
      .replace(/^(м\.|с\.|смт\.?)\s*/i, '')
      .split(',')[0]
      .trim()
    if (c) cities.set(c, (cities.get(c) ?? 0) + 1)
  }
  const channels = new Map<string, { key: string; n: number; sum: number }>()
  for (const o of inCur) {
    const k = o.source?.channel ?? 'direct'
    const c = channels.get(k) ?? { key: k, n: 0, sum: 0 }
    c.n++
    c.sum += net(o)
    channels.set(k, c)
  }
  const channelList = [...channels.values()].sort((a, b) => b.sum - a.sum)
  const topList = [...top.values()].sort((a, b) => b.qty - a.qty).slice(0, 6)
  const cityList = [...cities.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)

  const tasks = [
    {
      n: waiting,
      label: 'Незавершені: почали оформлення й не закінчили',
      href: '/admin/recovery',
      tone: 'bad',
    },
    {
      n: isNew,
      label: 'Нові — подзвонити й підтвердити',
      href: ordersLink({ '[status][equals]': 'processing' }),
      tone: 'warn',
    },
    {
      n: failed,
      label: 'Оплата карткою не пройшла',
      href: ordersLink({ '[paymentStatus][equals]': 'failed' }),
      tone: 'bad',
    },
    {
      n: bank,
      label: 'Чекають переказу на рахунок',
      href: ordersLink({ '[payment.type][equals]': 'bank', '[paymentStatus][equals]': 'pending' }),
      tone: 'warn',
    },
    {
      n: noWaybill,
      label: 'Підтверджені без ТТН — зібрати й відправити',
      href: ordersLink({ '[status][equals]': 'confirmed' }),
      tone: 'warn',
    },
    {
      n: pendingReviews,
      label: 'Відгуки на перевірці',
      href: '/admin/collections/reviews?where[or][0][and][0][status][equals]=pending',
      tone: 'warn',
    },
    {
      n: shipped,
      label: 'У дорозі',
      href: ordersLink({ '[status][equals]': 'shipped' }),
      tone: 'muted',
    },
  ]
  const urgent = tasks.filter((t) => t.tone !== 'muted').reduce((s, t) => s + t.n, 0)

  const closed =
    owner &&
    !!(
      await payload
        .findGlobal({ slug: 'store-access', depth: 0, overrideAccess: true })
        .catch(() => null)
    )?.closed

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

      {owner && <SetupChecklist payload={payload} />}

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
                      {p.title} — {p.inventory ?? 0}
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
        <Kpi label="Оплачено онлайн / отримано" value={`${paidShare}%`} />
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
                  rx="1.5"
                  width="7"
                  x={i * 10 + 1.5}
                  y={100 - (v / max) * 92}
                >
                  <title>{`${days[i]}: ${uah(v)}`}</title>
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
              <span>{days[0]}</span>
              <span>{days[days.length - 1]}</span>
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
                      <span
                        className={`op-badge op-badge--${o.status === 'processing' ? 'warn' : o.status === 'cancelled' ? 'bad' : o.status === 'completed' ? 'good' : 'muted'}`}
                      >
                        {ORDER_STAGES.find((s) => s.value === o.status)?.label}
                      </span>
                    </td>
                    <td className="shop-dash__muted">
                      {new Date(o.createdAt).toLocaleString('uk-UA', {
                        timeZone: 'Europe/Kyiv',
                        day: 'numeric',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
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
          Канали <span>· звідки приходять покупці (UTM, реклама, переходи)</span>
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

function Kpi({ label, value, delta }: { label: string; value: string; delta?: number }) {
  return (
    <div className="shop-dash__kpi">
      <span>{label}</span>
      <b>{value}</b>
      {delta !== undefined && (
        <small className={delta > 0 ? 'is-up' : delta < 0 ? 'is-down' : ''}>
          {delta > 0 ? '▲' : delta < 0 ? '▼' : '•'} {Math.abs(delta)}% до попереднього
        </small>
      )}
    </div>
  )
}
