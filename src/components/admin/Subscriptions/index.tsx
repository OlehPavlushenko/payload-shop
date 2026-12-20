// «Замовлення → Підписки» (/admin/subscriptions, a custom view; app «subscriptions», docs/subscriptions.md): the numbers
// on top (active, deliveries in the next 7 days, paused, cancelled in 30 days with the top reason), tabs «Потрібен
// дзвінок» (no answer after the date), «Найближчі 7 днів», «Активні», «Очікують оплати», «На паузі», «Скасовані»,
// search by name / phone; each row — the buyer, the box, how often, the next date, payment, deliveries, the state —
// opens the subscription's page (SubscriptionPanel). Job «orders». Uses the Payload Local API, ui/AdminPage, ../Pager,
// lib/subscriptions(.server); styles ../OrdersList/index.scss + ./index.scss.
import type { AdminViewServerProps, Where } from 'payload'
import Link from 'next/link'
import React from 'react'

import { Pager } from '@/components/admin/Pager'
import { AdminPage } from '@/components/admin/ui/AdminPage'
import { firstParam } from '@/lib/admin/format'
import { featureOn } from '@/lib/features'
import { CANCEL_REASONS, SUB_STATUS, intervalLabel, type CancelReason } from '@/lib/subscriptions'
import { dayUk, daysUntil, kyivDay } from '@/lib/subscriptionKit.server'
import type { Subscription } from '@/payload-types'

import '../OrdersList/index.scss'
import './index.scss'

const PER_PAGE = 25
const today = () => `${kyivDay()}T00:00:00.000Z`
const soon = () =>
  `${new Date(Date.parse(`${kyivDay()}T00:00:00Z`) + 8 * 86_400_000).toISOString().slice(0, 10)}T00:00:00.000Z`

const TABS: { key: string; label: string; where: () => Where }[] = [
  {
    key: 'call',
    label: 'Потрібен дзвінок',
    where: () => ({
      and: [{ status: { equals: 'active' } }, { 'cycle.needsCall': { equals: true } }] as Where[],
    }),
  },
  {
    key: 'soon',
    label: 'Найближчі 7 днів',
    where: () => ({
      and: [
        { status: { equals: 'active' } },
        { nextDate: { greater_than_equal: today() } },
        { nextDate: { less_than: soon() } },
      ] as Where[],
    }),
  },
  {
    key: 'late',
    label: 'Прострочені',
    where: () => ({
      and: [{ status: { equals: 'active' } }, { nextDate: { less_than: today() } }] as Where[],
    }),
  },
  { key: 'active', label: 'Активні', where: () => ({ status: { equals: 'active' } }) },
  { key: 'pending', label: 'Очікують оплати', where: () => ({ status: { equals: 'pending' } }) },
  { key: 'paused', label: 'На паузі', where: () => ({ status: { equals: 'paused' } }) },
  { key: 'cancelled', label: 'Скасовані', where: () => ({ status: { equals: 'cancelled' } }) },
]
/** 30 days before this request (ISO), for a where clause. */
const monthAgo = () => new Date(Date.now() - 30 * 86_400_000).toISOString()
const TONE: Record<string, string> = {
  active: 'good',
  pending: 'warn',
  paused: 'muted',
  cancelled: 'bad',
}

export async function Subscriptions(props: AdminViewServerProps) {
  const { initPageResult, searchParams } = props
  const title = 'Підписки'
  if (!featureOn('subscriptions'))
    return (
      <AdminPage job="orders" props={props} title={title}>
        <p>
          Додаток «Підписка на товари» вимкнено. Увімкнути:{' '}
          <Link href="/admin/apps">Налаштування → Додатки</Link>.
        </p>
      </AdminPage>
    )
  const payload = initPageResult.req.payload
  const q = String(firstParam(searchParams?.q) ?? '')
    .trim()
    .slice(0, 60)
  const search: Where[] = q
    ? [
        {
          or: [
            { 'contact.fullName': { like: q } },
            { 'contact.phone': { like: q.replace(/[^\d+]/g, '') || q } },
            { title: { like: q } },
          ],
        },
      ]
    : []
  const counts = await Promise.all(
    TABS.map((t) =>
      payload.count({
        collection: 'subscriptions',
        where: { and: [t.where(), ...search] },
        overrideAccess: true,
      }),
    ),
  )
  const first = TABS.findIndex((t, i) => t.key === 'call' && counts[i].totalDocs > 0)
  const tab =
    TABS.find((t) => t.key === firstParam(searchParams?.tab)) ?? TABS[first >= 0 ? first : 3]
  const page = Math.max(1, Number(firstParam(searchParams?.page)) || 1)
  const [list, cancelled] = await Promise.all([
    payload.find({
      collection: 'subscriptions',
      where: { and: [tab.where(), ...search] },
      sort: tab.key === 'cancelled' ? '-updatedAt' : 'nextDate',
      limit: PER_PAGE,
      page,
      depth: 0,
      overrideAccess: true,
    }),
    payload.find({
      collection: 'subscriptions',
      where: {
        and: [{ status: { equals: 'cancelled' } }, { 'cancel.at': { greater_than: monthAgo() } }],
      },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { cancel: true },
    }),
  ])
  const n = (key: string) => counts[TABS.findIndex((t) => t.key === key)].totalDocs
  const reasons = new Map<string, number>()
  for (const c of cancelled.docs)
    reasons.set(c.cancel?.reason ?? 'other', (reasons.get(c.cancel?.reason ?? 'other') ?? 0) + 1)
  const topReason = [...reasons].sort((a, b) => b[1] - a[1])[0]
  const saved = cancelled.docs.filter((c) => c.cancel?.saved).length
  const link = (t: string, p = 1) =>
    `/admin/subscriptions?${new URLSearchParams({ tab: t, ...(q ? { q } : {}), ...(p > 1 ? { page: String(p) } : {}) })}`

  return (
    <AdminPage
      className="subs"
      job="orders"
      props={props}
      subtitle="Покупці, що отримують товари регулярно. Перед кожною доставкою їм приходить нагадування, замовлення створюється після підтвердження."
      title={title}
    >
      <div className="subs__tiles">
        <div className="op-card">
          <h3>Активні</h3>
          <span className="op-big">{n('active')}</span>
          <span className="op-muted">
            {n('pending') ? `ще ${n('pending')} чекають оплати` : 'усі оплачені'}
          </span>
        </div>
        <div className="op-card">
          <h3>Доставки за 7 днів</h3>
          <span className="op-big">{n('soon')}</span>
          <span className="op-muted">
            {n('late') ? `прострочено: ${n('late')}` : 'без прострочених'}
          </span>
        </div>
        <div className="op-card">
          <h3>На паузі</h3>
          <span className="op-big">{n('paused')}</span>
          <span className="op-muted">відновляться самі</span>
        </div>
        <div className="op-card">
          <h3>Скасовано за 30 днів</h3>
          <span className="op-big">{cancelled.docs.length}</span>
          <span className="op-muted">
            {topReason
              ? `Частіше: «${CANCEL_REASONS[topReason[0] as CancelReason] ?? topReason[0]}»`
              : 'Нікого'}
            {saved ? ` · ${saved} спершу обрали іншу пропозицію` : ''}
          </span>
        </div>
      </div>

      <div className="orders-list__bar">
        <nav aria-label="Підписки" className="orders-list__tabs">
          {TABS.map((t, i) => (
            <a aria-current={t.key === tab.key ? 'page' : undefined} href={link(t.key)} key={t.key}>
              {t.label} <span>{counts[i].totalDocs}</span>
            </a>
          ))}
        </nav>
        <form action="/admin/subscriptions" className="orders-list__search" role="search">
          <input name="tab" type="hidden" value={tab.key} />
          <svg
            aria-hidden
            fill="none"
            height="16"
            stroke="currentColor"
            strokeWidth="2"
            viewBox="0 0 24 24"
            width="16"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            aria-label="Пошук"
            defaultValue={q}
            name="q"
            placeholder="Ім’я, телефон або товар"
            type="search"
          />
        </form>
      </div>

      <div className="orders-list__card">
        <div className="orders-list__scroll">
          <table className="orders-list__plain orders-list__cards">
            <thead>
              <tr>
                <th>Покупець</th>
                <th>Що привозимо</th>
                <th>Наступна доставка</th>
                <th>Оплата</th>
                <th className="is-num">Доставок</th>
                <th>Стан</th>
              </tr>
            </thead>
            <tbody>
              {(list.docs as Subscription[]).map((s) => {
                const status = s.status ?? 'active'
                const left = daysUntil(s.nextDate)
                const href = `/admin/collections/subscriptions/${s.id}`
                return (
                  <tr key={s.id}>
                    <td>
                      <a className="orders-list__num" href={href}>
                        {s.contact?.fullName || 'Без імені'}
                      </a>
                      <small>{s.contact?.phone}</small>
                    </td>
                    <td className="subs__box">
                      {(s.lines ?? [])
                        .map((l) => `${l.title}${(l.quantity ?? 1) > 1 ? ` × ${l.quantity}` : ''}`)
                        .join(', ')}
                      <small>{intervalLabel(s.days ?? 30)}</small>
                    </td>
                    <td data-label="Доставка:">
                      {status === 'cancelled' ? (
                        <span className="op-muted">—</span>
                      ) : (
                        <>
                          <b className="subs__nowrap">
                            {dayUk(status === 'paused' ? s.pausedUntil : s.nextDate)}
                          </b>
                          {status === 'active' && (
                            <small className={`subs__nowrap${left < 0 ? ' is-warn' : ''}`}>
                              {left < 0
                                ? `минуло ${-left} дн.`
                                : left === 0
                                  ? 'сьогодні'
                                  : `через ${left} дн.`}
                            </small>
                          )}
                          {s.cycle?.needsCall && (
                            <span className="op-badge op-badge--bad subs__block">
                              Потрібен дзвінок
                            </span>
                          )}
                          {!s.cycle?.needsCall && s.cycle?.remindedAt && status === 'active' && (
                            <small className="is-good">нагадування надіслано</small>
                          )}
                        </>
                      )}
                    </td>
                    <td data-label="Оплата:">{s.payment === 'cod' ? 'При отриманні' : 'Картка'}</td>
                    <td className="is-num" data-label="Доставок:">
                      <b>{s.count ?? 1}</b>
                    </td>
                    <td>
                      <span className={`op-badge op-badge--${TONE[status]}`}>
                        {SUB_STATUS[status].label}
                      </span>
                      {status === 'cancelled' && s.cancel?.reason && (
                        <small>{CANCEL_REASONS[s.cancel.reason as CancelReason]}</small>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {!list.docs.length && (
            <p className="orders-list__empty">
              <b>{q ? 'Нічого не знайдено' : 'Тут порожньо'}</b>
              <span>
                {tab.key === 'call'
                  ? 'Усі покупці відповіли на нагадування.'
                  : 'Підписки з’являться, коли покупці оформлять товар підпискою.'}
              </span>
            </p>
          )}
        </div>
      </div>
      {list.totalDocs > PER_PAGE && (
        <Pager
          href={(p) => link(tab.key, p)}
          page={page}
          perPage={PER_PAGE}
          total={list.totalDocs}
        />
      )}
    </AdminPage>
  )
}
