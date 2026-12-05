// «Аналітика» in the admin (/admin/analytics, a custom view), for 7 / 30 / 90 days against the period before:
// - four KPI cards (revenue, orders, average order, conversion = orders / visits) with a delta and a sparkline;
//   a click picks the one the big chart by day shows (this period and, dashed, the period before) — ./Interactive;
// - the store funnel: visits → viewed a product → added to the cart → started the checkout → ordered → paid or
//   received, each step with its share of the step before and the biggest loss in red (ProductStats' store row and
//   the orders; orders count only from the day the counters started), and where buyers came from (lib/attribution);
// - what to do about it: products looked at but not added to the cart, wanted but not bought, best sellers per view,
//   the most saved;
// - every product's interest (views, saved, cart, bought, view → cart and cart → purchase), sorted on the client.
// Cancelled and refunded orders don't count. Uses the Payload Local API, DefaultTemplate, lib/analytics.server
// kyivDay; styles from ../OrdersList and ./index.scss.
import { DefaultTemplate } from '@payloadcms/next/templates'
import type { AdminViewServerProps } from 'payload'

import { can } from '@/access/roles'
import { NoAccess } from '@/components/admin/NoAccess'
import Link from 'next/link'
import React from 'react'

import { CHANNELS, type Channel } from '@/lib/attribution'
import { kyivDay, kyivMidnight } from '@/lib/analytics.server'
import type { OrderLine } from '@/lib/checkout/placeOrder.server'
import type { Media } from '@/payload-types'

import { KpiPanel, ProductsTable, type Kpi, type ProductRow } from './Interactive'
import '../OrdersList/index.scss'
import './index.scss'
import { refundedSum } from '@/lib/checkout/refund.server'
import { firstParam, uahWhole } from '@/lib/admin/format'

const PERIODS = [
  { key: '7', label: '7 днів', days: 7 },
  { key: '30', label: '30 днів', days: 30 },
  { key: '90', label: '90 днів', days: 90 },
]
const DAY = 86400_000
/** The last `n` days up to today (Kyiv dates) and the `n` days before them, as of this request. */
const periodDays = (n: number) => {
  const now = Date.now()
  return {
    days: Array.from({ length: n }, (_, i) => kyivDay(new Date(now - (n - 1 - i) * DAY))),
    prevDays: Array.from({ length: n }, (_, i) => kyivDay(new Date(now - (2 * n - 1 - i) * DAY))),
  }
}

const one = firstParam
const pct = (a: number, b: number) => (b ? Math.min(100, Math.round((a / b) * 100)) : 0)
const uah = uahWhole
const span = (a: string, b: string) => {
  const f = (d: string, month: boolean) => new Date(`${d}T12:00:00`).toLocaleDateString('uk-UA', month ? { day: 'numeric', month: 'short' } : { day: 'numeric' })
  return a.slice(0, 7) === b.slice(0, 7) ? `${f(a, false)}–${f(b, true)}` : `${f(a, true)} – ${f(b, true)}`
}

export async function Analytics(props: AdminViewServerProps) {
  const { initPageResult, params, searchParams } = props
  if (!can(initPageResult.req.user, 'analytics')) return <NoAccess {...props} />
  const { req, permissions, visibleEntities, locale } = initPageResult
  const payload = req.payload
  const period = PERIODS.find((p) => p.key === one(searchParams?.period)) ?? PERIODS[1]
  const sort = one(searchParams?.sort) ?? 'views'

  // This period's days (Kyiv) and the same number of days before it
  const { days, prevDays } = periodDays(period.days)
  const fromDay = days[0]
  const prevFromDay = prevDays[0]
  const prevFromIso = kyivMidnight(prevFromDay).toISOString()

  const [{ docs: allStats }, { docs: allOrders }] = await Promise.all([
    payload.find({ collection: 'product-stats', where: { day: { greater_than_equal: prevFromDay } }, pagination: false, depth: 0, overrideAccess: true }),
    payload.find({
      collection: 'orders',
      where: { and: [{ createdAt: { greater_than_equal: prevFromIso } }, { status: { not_in: ['cancelled', 'refunded'] } }] },
      pagination: false,
      depth: 0,
      overrideAccess: true,
      select: { lines: true, amount: true, paymentStatus: true, status: true, createdAt: true, source: true, refunds: true },
    }),
  ])
  const orderDay = (o: { createdAt: string }) => kyivDay(new Date(o.createdAt))
  const stats = allStats.filter((s) => s.day >= fromDay)
  const orders = allOrders.filter((o) => orderDay(o) >= fromDay)
  const prevOrders = allOrders.filter((o) => orderDay(o) < fromDay)

  // ── KPI series by day ──
  const store = allStats.filter((s) => s.product === 0)
  const visitsOn = new Map(store.map((s) => [s.day, s.visits ?? 0]))
  const firstDay = store.map((s) => s.day).sort()[0]
  const perDay = (list: typeof allOrders, ds: string[]) => {
    const rev = new Map<string, number>()
    const cnt = new Map<string, number>()
    for (const o of list) {
      const d = orderDay(o)
      rev.set(d, (rev.get(d) ?? 0) + ((o.amount ?? 0) - refundedSum(o)) / 100)
      cnt.set(d, (cnt.get(d) ?? 0) + 1)
    }
    const revenue = ds.map((d) => rev.get(d) ?? 0)
    const count = ds.map((d) => cnt.get(d) ?? 0)
    const avg = ds.map((_, i) => (count[i] ? revenue[i] / count[i] : 0))
    const conv = ds.map((d, i) => {
      const v = visitsOn.get(d) ?? 0
      return v ? Math.round((count[i] / v) * 1000) / 10 : 0
    })
    return { revenue, count, avg, conv }
  }
  const cur = perDay(orders, days)
  const prev = perDay(prevOrders, prevDays)
  const total = (a: number[]) => a.reduce((s, v) => s + v, 0)
  // Conversion only over the days the visit counters ran (older orders had no visits counted)
  const convTotal = (list: typeof allOrders, ds: string[]) => {
    const counted = ds.filter((d) => firstDay && d >= firstDay)
    const visits = total(counted.map((d) => visitsOn.get(d) ?? 0))
    if (!visits) return null
    const n = list.filter((o) => counted.includes(orderDay(o))).length
    return Math.round((n / visits) * 1000) / 10
  }
  const curRev = total(cur.revenue)
  const prevRev = total(prev.revenue)
  const hadPrev = prevOrders.length > 0
  const kpis: Kpi[] = [
    { key: 'revenue', label: 'Виручка', kind: 'uah', total: curRev, prevTotal: hadPrev ? prevRev : null, series: cur.revenue, prev: prev.revenue },
    { key: 'orders', label: 'Замовлення', kind: 'count', total: orders.length, prevTotal: hadPrev ? prevOrders.length : null, series: cur.count, prev: prev.count },
    {
      key: 'avg',
      label: 'Середній чек',
      kind: 'uah',
      total: orders.length ? curRev / orders.length : 0,
      prevTotal: hadPrev ? prevRev / prevOrders.length : null,
      series: cur.avg,
      prev: prev.avg,
    },
    { key: 'conv', label: 'Конверсія у замовлення', kind: 'pct', total: convTotal(orders, days) ?? 0, prevTotal: convTotal(prevOrders, prevDays), series: cur.conv, prev: prev.conv },
  ]

  // ── Store funnel ──
  const curStore = stats.filter((s) => s.product === 0)
  const sum = (k: 'visits' | 'views' | 'cart' | 'checkout') => curStore.reduce((a, s) => a + (s[k] ?? 0), 0)
  const counted = firstDay ? orders.filter((o) => orderDay(o) >= firstDay) : []
  const done = counted.filter((o) => o.paymentStatus === 'paid' || o.status === 'completed').length
  const funnel = [
    { label: 'Зайшли на сайт', n: sum('visits') },
    { label: 'Дивились товар', n: sum('views') },
    { label: 'Додали в кошик', n: sum('cart') },
    { label: 'Почали оформлення', n: sum('checkout') },
    { label: 'Оформили замовлення', n: counted.length },
    { label: 'Оплатили або отримали', n: done },
  ]
  // The step that loses the most (only where the step before had people). Not the last one: cash-on-delivery
  // orders on their way count there only once received, so it is low by nature
  let worst = -1
  let worstRate = 101
  funnel.forEach((f, i) => {
    if (!i || i === funnel.length - 1 || !funnel[i - 1].n) return
    const r = pct(f.n, funnel[i - 1].n)
    if (r < worstRate) {
      worstRate = r
      worst = i
    }
  })

  // ── Channels ──
  const chMap = new Map<string, { key: string; n: number; sum: number }>()
  for (const o of orders) {
    const k = o.source?.channel ?? 'direct'
    const c = chMap.get(k) ?? { key: k, n: 0, sum: 0 }
    c.n++
    c.sum += (o.amount ?? 0) - refundedSum(o)
    chMap.set(k, c)
  }
  const channels = [...chMap.values()].sort((a, b) => b.sum - a.sum)
  const chMax = Math.max(1, ...channels.map((c) => c.sum))

  // ── Per product ──
  const rows = new Map<number, ProductRow>()
  const row = (id: number) => rows.get(id) ?? rows.set(id, { id, title: '', image: null, views: 0, wishlist: 0, cart: 0, bought: 0, orders: 0 }).get(id)!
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
      select: { title: true, gallery: true },
    })
    for (const p of products) {
      const r = rows.get(p.id)!
      r.title = p.title
      const img = p.gallery?.[0]?.image
      r.image = img && typeof img === 'object' ? ((img as Media).thumbnailURL ?? (img as Media).url ?? null) : null
    }
  }
  const all = [...rows.values()].filter((r) => r.title)

  // What to do about it (a product needs a few views before a rate means anything)
  const minViews = Math.max(3, Math.round(sum('views') / 50))
  const lookNoCart = all.filter((r) => r.views >= minViews && pct(r.cart, r.views) < 10).sort((a, b) => b.views - a.views).slice(0, 4)
  const wantNoBuy = all.filter((r) => r.cart + r.wishlist >= 2 && r.orders === 0).sort((a, b) => b.cart + b.wishlist - (a.cart + a.wishlist)).slice(0, 4)
  const sellers = all.filter((r) => r.views >= minViews && r.orders > 0).sort((a, b) => b.orders / b.views - a.orders / a.views).slice(0, 4)
  const saved = all.filter((r) => r.wishlist > 0).sort((a, b) => b.wishlist - a.wishlist).slice(0, 4)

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
            <p>
              {span(days[0], days[days.length - 1])} · порівняно з {span(prevDays[0], prevDays[prevDays.length - 1])}
            </p>
          </div>
          <div className="analytics__controls">
            <span className="analytics__compare">
              <i /> попередній період
            </span>
            <nav aria-label="Період" className="an-seg">
              {PERIODS.map((p) => (
                <Link aria-current={p.key === period.key ? 'page' : undefined} href={`/admin/analytics?period=${p.key}`} key={p.key} scroll={false}>
                  {p.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>

        <KpiPanel days={days} kpis={kpis} />

        <div className="analytics__row">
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
                        ↓ {pct(f.n, funnel[i - 1].n)}% пройшли далі{i === worst ? ' · найбільша втрата' : ''}
                        {i === funnel.length - 1 ? ' · накладений платіж рахується, коли покупець забрав посилку' : ''}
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
              <p className="analytics__since">Лічильники візитів працюють з {new Date(`${firstDay}T12:00:00`).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' })}.</p>
            )}
          </section>

          <section className="an-card">
            <header className="an-card__head">
              <div>
                <h2>Звідки приходять</h2>
                <p>Замовлення за каналом і їх сума.</p>
              </div>
            </header>
            {channels.length ? (
              <ul className="an-bars">
                {channels.map((c) => (
                  <li key={c.key}>
                    <span>{CHANNELS[c.key as Channel] ?? c.key}</span>
                    <span>
                      <b>{uah(c.sum)}</b> <small>· {c.n} замовл.</small>
                    </span>
                    <em>
                      <i style={{ width: `${Math.max(2, (c.sum / chMax) * 100)}%` }} />
                    </em>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="orders-list__empty">Замовлень за період ще немає.</p>
            )}
          </section>
        </div>

        <div className="analytics__grid">
          <Insight empty="Поки нічого тривожного." hint="Можливо, справа у фото, ціні чи описі." rows={lookNoCart} title="Дивляться, але не кладуть у кошик" tone="warn" value={(r) => `${r.views} перегл. · ${pct(r.cart, r.views)}% у кошик`} />
          <Insight empty="Поки нічого." hint="Кандидати на знижку, нагадування чи розсилку." rows={wantNoBuy} title="Хочуть, але не купують" tone="bad" value={(r) => `${r.cart} у кошик · ${r.wishlist} в обране`} />
          <Insight empty="Ще немає продажів із переглядами." hint="Їх варто рекламувати й ставити на головну." rows={sellers} title="Найкраще продаються з перегляду" tone="good" value={(r) => `${pct(r.orders, r.views)}% переглядів → покупка`} />
          <Insight empty="Ще нічого не зберігали." hint="Що люди відкладають на потім." rows={saved} title="Найчастіше в обраному" tone="muted" value={(r) => `${r.wishlist} разів`} />
        </div>

        <section className="an-card an-card--flush">
          <header className="an-card__head">
            <div>
              <h2>Товари</h2>
              <p>Найбільші зверху. Натисніть назву колонки, щоб упорядкувати за нею.</p>
            </div>
          </header>
          <ProductsTable initial={sort} rows={all} />
        </section>
      </div>
    </DefaultTemplate>
  )
}

function Insight({ title, hint, rows, value, empty, tone }: { title: string; hint: string; rows: ProductRow[]; value: (r: ProductRow) => string; empty: string; tone: 'bad' | 'warn' | 'good' | 'muted' }) {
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
