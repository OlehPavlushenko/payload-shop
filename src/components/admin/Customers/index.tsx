// «Клієнти» in the admin (/admin/customers, a custom view): everyone who ordered, gathered from the orders by
// phone — name, phone, email, city, how many orders and how much they bought (cancelled ones don't count), the
// last order and the channel they first came from. Sorted by spend or by the last order; a search by name, phone
// or email. A row opens that buyer's orders. Uses the Payload Local API, DefaultTemplate (the admin's frame),
// lib/attribution, lib/plural; styles from ../OrdersList.
import { DefaultTemplate } from '@payloadcms/next/templates'
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { CHANNELS, type Channel } from '@/lib/attribution'
import { pluralUk } from '@/lib/plural'

import '../OrdersList/index.scss'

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
}

const uah = (kop: number) => `${Math.round(kop / 100).toLocaleString('uk-UA')} ₴`
const one = (v: unknown) => (Array.isArray(v) ? v[0] : v) as string | undefined

export async function Customers({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  const payload = req.payload
  const q = (one(searchParams?.q) ?? '').trim().toLowerCase()
  const sort = one(searchParams?.sort) === 'recent' ? 'recent' : 'spent'

  const { docs } = await payload.find({
    collection: 'orders',
    pagination: false,
    depth: 0,
    overrideAccess: true,
    sort: 'createdAt',
    select: { contact: true, customerEmail: true, amount: true, status: true, createdAt: true, delivery: true, source: true },
  })

  const map = new Map<string, Buyer>()
  for (const o of docs) {
    const digits = (o.contact?.phone ?? '').replace(/\D/g, '')
    const key = digits || o.customerEmail || `#${o.id}`
    const b =
      map.get(key) ??
      ({ key, name: '', phone: o.contact?.phone ?? '', email: '', city: '', orders: 0, spent: 0, last: '', firstChannel: CHANNELS[(o.source?.firstChannel ?? o.source?.channel ?? 'direct') as Channel] ?? '', cancelled: 0 } as Buyer)
    b.name = o.contact?.fullName || b.name
    b.email = o.customerEmail || b.email
    b.city = (o.delivery?.city ?? '').replace(/^(м\.|с\.|смт\.?)\s*/i, '').split(',')[0] || b.city
    b.last = o.createdAt
    if (o.status === 'cancelled' || o.status === 'refunded') b.cancelled++
    else {
      b.orders++
      b.spent += o.amount ?? 0
    }
    map.set(key, b)
  }
  let list = [...map.values()]
  if (q) list = list.filter((b) => `${b.name} ${b.phone} ${b.phone.replace(/\D/g, '')} ${b.email}`.toLowerCase().includes(q))
  list.sort((a, b) => (sort === 'recent' ? b.last.localeCompare(a.last) : b.spent - a.spent))
  const repeat = [...map.values()].filter((b) => b.orders > 1).length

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
      <div className="orders-list">
        <header className="orders-list__head">
          <h1>Клієнти</h1>
          <p>
            {map.size} {pluralUk(map.size, ['покупець', 'покупці', 'покупців'])}, з них {repeat} купували більше одного разу. Зібрано з
            замовлень за телефоном.
          </p>
        </header>

        <nav aria-label="Сортування" className="orders-list__tabs">
          <a aria-current={sort === 'spent' ? 'page' : undefined} href={`/admin/customers?sort=spent${q ? `&q=${encodeURIComponent(q)}` : ''}`}>
            Найбільше купили
          </a>
          <a aria-current={sort === 'recent' ? 'page' : undefined} href={`/admin/customers?sort=recent${q ? `&q=${encodeURIComponent(q)}` : ''}`}>
            Нещодавні
          </a>
        </nav>

        <form action="/admin/customers" className="orders-list__search" method="get">
          <input name="sort" type="hidden" value={sort} />
          <input aria-label="Пошук" defaultValue={q} name="q" placeholder="Ім’я, телефон або email" type="search" />
          <button className="op-btn" type="submit">
            Знайти
          </button>
        </form>

        <div className="orders-list__card">
          <div className="orders-list__scroll">
            <table className="orders-list__plain">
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
                {list.slice(0, 200).map((b) => (
                  <tr key={b.key}>
                    <td>
                      <a className="orders-list__num" href={`/admin/collections/orders?q=${encodeURIComponent(b.phone.replace(/\D/g, '') || b.email)}`}>
                        {b.name || 'Без імені'}
                      </a>
                      <small>
                        {b.phone && <a href={`tel:${b.phone.replace(/\s/g, '')}`}>{b.phone}</a>}
                        {b.email && ` · ${b.email}`}
                      </small>
                    </td>
                    <td>{b.city}</td>
                    <td>{b.firstChannel}</td>
                    <td className="is-num">
                      <b>{b.orders}</b>
                      {b.cancelled > 0 && <small>+{b.cancelled} скас.</small>}
                    </td>
                    <td className="is-num">
                      <b>{uah(b.spent)}</b>
                    </td>
                    <td>{new Date(b.last).toLocaleDateString('uk-UA', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!list.length && <p className="orders-list__empty">Нікого не знайдено.</p>}
          </div>
        </div>
      </div>
    </DefaultTemplate>
  )
}
