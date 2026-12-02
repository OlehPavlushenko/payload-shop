// «Аналітика» in the admin (/admin/analytics, a custom view): what buyers do before they buy, for 7 / 30 / 90 days.
// - The store funnel: visits → viewed a product → added to the cart → started the checkout → ordered → paid or
//   received, each step with its share of the step before (from ProductStats' store row and the orders).
// - What to do about it: products people look at but don't add to the cart (photos, price, description?),
//   products added to the cart or saved but not bought (a discount, a reminder?), the best sellers per view (worth
//   advertising), the most saved.
// - Every product's interest: views, saved, added to the cart, bought, view → cart and cart → purchase rates;
//   sortable. Cancelled orders don't count. Uses the Payload Local API, DefaultTemplate, lib/analytics.server
//   kyivDay; styles from ../OrdersList and ./index.scss.
import { DefaultTemplate } from '@payloadcms/next/templates'
import type { AdminViewServerProps } from 'payload'
import Link from 'next/link'
import React from 'react'

import { kyivDay } from '@/lib/analytics.server'
import type { OrderLine } from '@/lib/checkout/placeOrder.server'
import type { Media } from '@/payload-types'

import '../OrdersList/index.scss'
import './index.scss'

const PERIODS = [
  { key: '7', label: '7 днів', days: 7 },
  { key: '30', label: '30 днів', days: 30 },
  { key: '90', label: '90 днів', days: 90 },
]
const SORTS = [
  { key: 'views', label: 'Перегляди' },
  { key: 'wishlist', label: 'В обране' },
  { key: 'cart', label: 'У кошик' },
  { key: 'bought', label: 'Купили' },
]
type Row = { id: number; title: string; image: string | null; slug: string; views: number; wishlist: number; cart: number; bought: number; orders: number }

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v) as string | undefined
const pct = (a: number, b: number) => (b ? Math.min(100, Math.round((a / b) * 100)) : 0)

export async function Analytics({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req, permissions, visibleEntities, locale } = initPageResult
  const payload = req.payload
  const period = PERIODS.find((p) => p.key === one(searchParams?.period)) ?? PERIODS[1]
  const sort = SORTS.find((s) => s.key === one(searchParams?.sort))?.key ?? 'views'
  const fromDay = kyivDay(new Date(Date.now() - (period.days - 1) * 86400_000))
  const fromIso = new Date(`${fromDay}T00:00:00+02:00`).toISOString()

  const [{ docs: stats }, { docs: orders }] = await Promise.all([
    payload.find({ collection: 'product-stats', where: { day: { greater_than_equal: fromDay } }, pagination: false, depth: 0, overrideAccess: true }),
    payload.find({
      collection: 'orders',
      where: { and: [{ createdAt: { greater_than_equal: fromIso } }, { status: { not_in: ['cancelled', 'refunded'] } }] },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { lines: true, paymentStatus: true, status: true, createdAt: true },
    }),
  ])

  // Store funnel
  const store = stats.filter((s) => s.product === 0)
  const sum = (k: 'visits' | 'views' | 'cart' | 'checkout') => store.reduce((a, s) => a + (s[k] ?? 0), 0)
  // Orders count in the funnel only from the day the counters started (older orders had no visits counted)
  const firstDay = store.map((s) => s.day).sort()[0]
  const counted = firstDay ? orders.filter((o) => kyivDay(new Date(o.createdAt)) >= firstDay) : []
  const done = counted.filter((o) => o.paymentStatus === 'paid' || o.status === 'completed').length
  const funnel = [
    { label: 'Зайшли на сайт', n: sum('visits') },
    { label: 'Дивились товар', n: sum('views') },
    { label: 'Додали в кошик', n: sum('cart') },
    { label: 'Почали оформлення', n: sum('checkout') },
    { label: 'Оформили замовлення', n: counted.length },
    { label: 'Оплатили або отримали', n: done },
  ]

  // Per product
  const rows = new Map<number, Row>()
  const row = (id: number) => rows.get(id) ?? rows.set(id, { id, title: '', image: null, slug: '', views: 0, wishlist: 0, cart: 0, bought: 0, orders: 0 }).get(id)!
  for (const s of stats) {
    if (!s.product) continue
    const r = row(s.product)
    r.views += s.views ?? 0
    r.wishlist += s.wishlist ?? 0
    r.cart += s.cart ?? 0
  }
  for (const o of orders) {
    const seen = new Set<number>()
    for (const l of (o.lines ?? []) as OrderLine[]) {
      const r = row(l.product)
      r.bought += l.quantity
      if (!seen.has(l.product)) r.orders++
      seen.add(l.product)
    }
  }
  if (rows.size) {
    const { docs: products } = await payload.find({
      collection: 'products',
      where: { id: { in: [...rows.keys()] } },
      pagination: false,
      depth: 1,
      overrideAccess: true,
      select: { title: true, slug: true, gallery: true },
    })
    for (const p of products) {
      const r = rows.get(p.id)!
      r.title = p.title
      r.slug = p.slug ?? ''
      const img = p.gallery?.[0]?.image
      r.image = img && typeof img === 'object' ? ((img as Media).url ?? null) : null
    }
  }
  const all = [...rows.values()].filter((r) => r.title)
  const list = [...all].sort((a, b) => (b[sort as keyof Row] as number) - (a[sort as keyof Row] as number))

  // What to do about it (a product needs a few views before a rate means anything)
  const minViews = Math.max(3, Math.round(sum('views') / 50))
  const lookNoCart = all.filter((r) => r.views >= minViews && pct(r.cart, r.views) < 10).sort((a, b) => b.views - a.views).slice(0, 5)
  const wantNoBuy = all.filter((r) => r.cart + r.wishlist >= 2 && r.orders === 0).sort((a, b) => b.cart + b.wishlist - (a.cart + a.wishlist)).slice(0, 5)
  const sellers = all.filter((r) => r.views >= minViews && r.orders > 0).sort((a, b) => b.orders / b.views - a.orders / a.views).slice(0, 5)
  const saved = all.filter((r) => r.wishlist > 0).sort((a, b) => b.wishlist - a.wishlist).slice(0, 5)

  const link = (changes: Record<string, string>) => {
    const p = new URLSearchParams({ period: period.key, sort, ...changes })
    return `/admin/analytics?${p}`
  }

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
      <div className="orders-list analytics">
        <header className="analytics__head">
          <div className="orders-list__head">
            <h1>Аналітика</h1>
            <p>Що роблять покупці перед покупкою. Рахуємо відвідувачів, а не кліки: кожна дія — раз за візит.</p>
          </div>
          <nav aria-label="Період" className="orders-list__tabs">
            {PERIODS.map((p) => (
              <Link aria-current={p.key === period.key ? 'page' : undefined} href={link({ period: p.key })} key={p.key} scroll={false}>
                {p.label}
              </Link>
            ))}
          </nav>
        </header>

        <section className="orders-list__card analytics__funnel">
          <h2>Воронка магазину</h2>
          <ol>
            {funnel.map((f, i) => (
              <li key={f.label}>
                <div>
                  <span>{f.label}</span>
                  <b>{f.n.toLocaleString('uk-UA')}</b>
                </div>
                <i style={{ width: `${Math.max(1, pct(f.n, funnel[0].n || 1))}%` }} />
                <small>{i === 0 ? 'усі візити' : `${pct(f.n, funnel[i - 1].n)}% від попереднього кроку`}</small>
              </li>
            ))}
          </ol>
          {funnel[0].n === 0 ? (
            <p className="orders-list__empty">Даних ще немає: лічильники працюють від сьогодні.</p>
          ) : (
            firstDay &&
            firstDay > fromDay && <p className="analytics__since">Лічильники працюють з {new Date(firstDay).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })}.</p>
          )}
        </section>

        <div className="analytics__grid">
          <Insight empty="Поки нічого тривожного." hint="Можливо, справа у фото, ціні чи описі." rows={lookNoCart} title="Дивляться, але не кладуть у кошик" value={(r) => `${r.views} перегл. · ${pct(r.cart, r.views)}% у кошик`} />
          <Insight empty="Поки нічого." hint="Кандидати на знижку, нагадування чи розсилку." rows={wantNoBuy} title="Хочуть, але не купують" value={(r) => `${r.cart} у кошик · ${r.wishlist} в обране`} />
          <Insight empty="Ще немає продажів із переглядами." hint="Їх варто рекламувати й ставити на головну." rows={sellers} title="Найкраще продаються з перегляду" value={(r) => `${pct(r.orders, r.views)}% переглядів → покупка`} />
          <Insight empty="Ще нічого не зберігали." hint="Що люди відкладають на потім." rows={saved} title="Найчастіше в обраному" value={(r) => `${r.wishlist} разів`} />
        </div>

        <section className="orders-list__card">
          <header className="analytics__table-head">
            <h2>Інтерес до товарів</h2>
            <p>Найбільші зверху. Натисніть назву колонки, щоб упорядкувати за нею.</p>
          </header>
          <div className="orders-list__scroll">
            <table className="orders-list__plain">
              <thead>
                <tr>
                  <th>Товар</th>
                  <SortTh at={sort} href={link({ sort: 'views' })} k="views">
                    Перегляди
                  </SortTh>
                  <SortTh at={sort} href={link({ sort: 'wishlist' })} k="wishlist">
                    В обране
                  </SortTh>
                  <SortTh at={sort} href={link({ sort: 'cart' })} k="cart">
                    У кошик
                  </SortTh>
                  <SortTh at={sort} href={link({ sort: 'bought' })} k="bought">
                    Купили
                  </SortTh>
                  <th className="is-num">Перегляд → кошик</th>
                  <th className="is-num">Кошик → покупка</th>
                </tr>
              </thead>
              <tbody>
                {list.slice(0, 100).map((r) => (
                  <tr className="is-static" key={r.id}>
                    <td>
                      <a className="analytics__product" href={`/admin/collections/products/${r.id}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {r.image ? <img alt="" src={r.image} /> : <span />}
                        {r.title}
                      </a>
                    </td>
                    <td className="is-num">{r.views}</td>
                    <td className="is-num">{r.wishlist}</td>
                    <td className="is-num">{r.cart}</td>
                    <td className="is-num">
                      <b>{r.bought}</b>
                      {r.orders > 0 && <small>{r.orders} замовл.</small>}
                    </td>
                    <td className="is-num">{r.views ? `${pct(r.cart, r.views)}%` : '—'}</td>
                    <td className="is-num">{r.cart ? `${Math.min(100, pct(r.orders, r.cart))}%` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!list.length && <p className="orders-list__empty">Даних за період ще немає.</p>}
          </div>
        </section>
      </div>
    </DefaultTemplate>
  )
}

// A sortable column title: a link that orders the table by it; the current one is marked ▼ (aria-sort)
function SortTh({ k, at, href, children }: { k: string; at: string; href: string; children: React.ReactNode }) {
  const on = k === at
  return (
    <th aria-sort={on ? 'descending' : undefined} className={`is-num analytics__sort${on ? ' is-on' : ''}`}>
      {/* Client navigation without scrolling: the table stays where the manager is looking */}
      <Link href={href} scroll={false} title="Упорядкувати за цією колонкою">
        {children}
        <i aria-hidden>▼</i>
      </Link>
    </th>
  )
}

function Insight({ title, hint, rows, value, empty }: { title: string; hint: string; rows: Row[]; value: (r: Row) => string; empty: string }) {
  return (
    <section className="orders-list__card analytics__insight">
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
        <p className="analytics__empty">{empty}</p>
      )}
    </section>
  )
}
