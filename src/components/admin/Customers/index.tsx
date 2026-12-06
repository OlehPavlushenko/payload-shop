// «Клієнти» in the admin (/admin/customers, a custom view): everyone who ordered, gathered from the orders by
// phone — name, phone, email, city, how many orders and how much they bought (cancelled ones don't count), the
// last order and the channel they first came from. Sorted by spend or by the last order; a search by name, phone
// or email (one row with the tabs, like the orders list); 25 a page (../Pager). On top four tiles: buyers, who came back (and the share),
// the average order, the total. Each buyer with initials and «постійний» for repeat buyers; the name opens their
// orders. Buyers are counted in the database (lib/customers.server: one page, not every order). Uses the Payload Local API, DefaultTemplate (the admin's frame), lib/attribution, lib/plural; styles
// from ../OrdersList and ./index.scss.
import { DefaultTemplate } from '@payloadcms/next/templates'
import type { AdminViewServerProps } from 'payload'

import { can } from '@/access/roles'
import { NoAccess } from '@/components/admin/NoAccess'
import { Pager } from '@/components/admin/Pager'
import React from 'react'

import { CHANNELS, type Channel } from '@/lib/attribution'

import '../OrdersList/index.scss'
import './index.scss'
import { cityShort, firstParam, uahWhole } from '@/lib/admin/format'
import { loadBuyers } from '@/lib/customers.server'

type Buyer = {
  key: string
  name: string
  phone: string
  email: string
  city: string
  orders: number
  spent: number
  last: string
  firstChannel: string
  cancelled: number
  /** The account behind the orders (for the bonus balance), if any. */
  user?: number
  bonus?: number
}

const uah = uahWhole
const one = firstParam

const PER_PAGE = 25

export async function Customers(props: AdminViewServerProps) {
  const { initPageResult, params, searchParams } = props
  if (!can(initPageResult.req.user, 'orders')) return <NoAccess {...props} />
  const { req, permissions, visibleEntities, locale } = initPageResult
  const payload = req.payload
  const q = (one(searchParams?.q) ?? '').trim().toLowerCase()
  const sort = one(searchParams?.sort) === 'recent' ? 'recent' : 'spent'

  const pageWanted = Math.max(1, Number(one(searchParams?.page)) || 1)
  // Counted in the database (lib/customers.server): one page of buyers and the tiles, not every order
  const { rows, total, totals } = await loadBuyers(payload, { q, sort, page: pageWanted, perPage: PER_PAGE })
  const list: Buyer[] = rows.map((r) => ({
    ...r,
    city: cityShort(r.city),
    firstChannel: CHANNELS[r.firstChannel as Channel] ?? '',
    user: r.user ?? undefined,
  }))
  // Bonus balances of this page's buyers with an account (the active ledger entries, collections/BonusEntries)
  const users = [...new Set(list.map((b) => b.user).filter((u): u is number => !!u))]
  if (users.length) {
    const { docs: entries } = await payload.find({
      collection: 'bonus-entries',
      where: { and: [{ customer: { in: users } }, { status: { equals: 'active' } }] },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { customer: true, amount: true },
    })
    const sum = new Map<number, number>()
    for (const e of entries) {
      const u = typeof e.customer === 'object' ? e.customer.id : e.customer
      sum.set(u, (sum.get(u) ?? 0) + (e.amount ?? 0))
    }
    for (const b of list) if (b.user) b.bonus = Math.max(0, sum.get(b.user) ?? 0)
  }
  const { repeat, buyers, spent: totalSpent, orders: totalOrders } = totals
  const initials = (name: string) =>
    (name || '?')
      .split(/\s+/)
      .map((w) => w[0])
      .slice(0, 2)
      .join('')
      .toUpperCase()
  const sortLink = (s: string) => `/admin/customers?sort=${s}${q ? `&q=${encodeURIComponent(q)}` : ''}`
  const page = pageWanted
  const pageLink = (p: number) => `${sortLink(sort)}${p > 1 ? `&page=${p}` : ''}`

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={locale}
      params={params}
      payload={payload}
      permissions={permissions}
      req={req}
      searchParams={searchParams}
      user={req.user ?? undefined}
      visibleEntities={visibleEntities}
    >
      <div className="orders-list customers">
        <header className="orders-list__head">
          <h1>Покупці</h1>
          <p>Усі, хто замовляв, зібрані із замовлень за телефоном. Натисніть імʼя, щоб побачити його замовлення.</p>
        </header>

        <div className="customers__kpis">
          <div>
            <span>Купили хоч раз</span>
            <b>{buyers.toLocaleString('uk-UA')}</b>
          </div>
          <div>
            <span>Повернулися ще раз</span>
            <b>
              {repeat} <small>{buyers ? Math.round((repeat / buyers) * 100) : 0}%</small>
            </b>
          </div>
          <div>
            <span>Середній чек</span>
            <b>{uah(totalOrders ? totalSpent / totalOrders : 0)}</b>
          </div>
          <div>
            <span>Купили разом</span>
            <b>{uah(totalSpent)}</b>
          </div>
        </div>

        <div className="orders-list__bar">
          <nav aria-label="Сортування" className="orders-list__tabs">
            <a aria-current={sort === 'spent' ? 'page' : undefined} href={sortLink('spent')}>
              Найбільше купили
            </a>
            <a aria-current={sort === 'recent' ? 'page' : undefined} href={sortLink('recent')}>
              Нещодавні
            </a>
          </nav>
          <form action="/admin/customers" className="orders-list__search" method="get" role="search">
            <input name="sort" type="hidden" value={sort} />
            <svg aria-hidden fill="none" height="16" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" width="16">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <input aria-label="Пошук" defaultValue={q} name="q" placeholder="Імʼя, телефон або email" type="search" />
            {q && (
              <a aria-label="Скинути пошук" className="orders-list__clear" href={`/admin/customers?sort=${sort}`}>
                ×
              </a>
            )}
          </form>
        </div>

        <div className="orders-list__card">
          <div className="orders-list__scroll">
            <table className="orders-list__plain orders-list__cards">
              <thead>
                <tr>
                  <th>Покупець</th>
                  <th>Місто</th>
                  <th>Перший візит</th>
                  <th className="is-num">Замовлень</th>
                  <th className="is-num">Купив на</th>
                  <th>Останнє</th>
                </tr>
              </thead>
              <tbody>
                {list.map((b) => (
                  <tr key={b.key}>
                    <td>
                      <span className="customers__who">
                        <span aria-hidden className="customers__avatar">
                          {initials(b.name)}
                        </span>
                        <span>
                          <span className="orders-list__line">
                            <a className="orders-list__num" href={`/admin/collections/orders?q=${encodeURIComponent(b.phone.replace(/\D/g, '') || b.email)}`}>
                              {b.name || 'Без імені'}
                            </a>
                            {b.orders > 1 && <span className="op-badge op-badge--good">постійний</span>}
                          </span>
                          <small>
                            {b.phone && <a href={`tel:${b.phone.replace(/\s/g, '')}`}>{b.phone}</a>}
                            {b.email && ` · ${b.email}`}
                          </small>
                        </span>
                      </span>
                    </td>
                    <td data-label="Місто">{b.city}</td>
                    <td data-label="Перший візит">{b.firstChannel}</td>
                    <td className="is-num" data-label="Замовлень">
                      <b>{b.orders}</b>
                      {b.cancelled > 0 && <small>+{b.cancelled} скас.</small>}
                    </td>
                    <td className="is-num" data-label="Купив на">
                      <b>{uah(b.spent)}</b>
                      {(b.bonus ?? 0) > 0 && <small>бонусів {Math.round(b.bonus! / 100)}</small>}
                    </td>
                    <td data-label="Останнє">{new Date(b.last).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!list.length && (
              <div className="orders-list__empty">
                <b>{q ? `Нікого не знайшли за «${q}»` : 'Покупців ще немає'}</b>
                <span>{q ? 'Перевірте імʼя чи телефон.' : 'Вони зʼявляться тут після перших замовлень.'}</span>
              </div>
            )}
          </div>
        </div>
        {total > PER_PAGE && <Pager href={pageLink} page={page} perPage={PER_PAGE} total={total} />}
      </div>
    </DefaultTemplate>
  )
}
