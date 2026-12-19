// The orders list in the admin, a manager's work table like Shopify's and the BioHarmony dashboard's
// (replaces the collection's default list view; server component): tabs by stage with counts — Усі, Нові,
// Підтверджені, Відправлені, Отримані, Скасовані, plus Не оплачені and Без ТТН — a search by number, name, phone,
// email or ТТН (one row with the tabs), filters «Доставка / Оплата / Звідки / Період» under them (ui/ListFilters) and
// «Мої вигляди» (ui/SavedViews: the tab, search and filters saved under a name), 25 orders a page, each row with the buyer and phone, where they came from, delivery with the ТТН
// and where the parcel is (Nova Poshta, kept 10 minutes), payment and its status, the sum and the stage. Rows
// are ticked for one action on all (OrdersTable: confirm, ТТН, paid, labels in one PDF); «+ Нове замовлення» opens ../NewOrder (a phone / messenger order); «Експорт в Excel» downloads
// the tab, search and filters as a CSV (collections/Orders/endpoints). Tabs, search, filters: collections/Orders/listQuery. Uses the Payload Local
// API, lib/checkout (options, novaposhta.server), lib/attribution; styles in ./index.scss. Only the orders job (access/roles).
import type { ListViewServerProps } from 'payload'
import Link from 'next/link'
import React from 'react'
import { ChosenTab } from '@/components/admin/ui/ChosenTab'

import { can } from '@/access/roles'
import { CHANNELS, type Channel } from '@/lib/attribution'
import { trackParcels } from '@/lib/checkout/novaposhta.server'
import { CARRIERS, PAYMENTS, type Carrier, type PaymentType } from '@/lib/checkout/options'

import {
  findTab,
  ORDER_FILTERS,
  ORDER_TABS,
  orderWhere,
  readOrderFilters,
  type OrderTab,
} from '@/collections/Orders/listQuery'
import { Pager } from '@/components/admin/Pager'
import { ListFilters } from '@/components/admin/ui/ListFilters'
import { SavedViews } from '@/components/admin/ui/SavedViews'
import { loadSavedViews } from '@/lib/admin/savedViews.server'
import { viewQuery } from '@/lib/admin/viewQuery'

import { OrdersTable, type Row } from './OrdersTable'
import './index.scss'
import { cityShort, firstParam } from '@/lib/admin/format'

const PER_PAGE = 25

const one = firstParam

/** What a saved view of this list keeps (lib/admin/viewQuery) */
const VIEW_KEYS = ['tab', 'q', ...ORDER_FILTERS.map((f) => f.key)] as const

export async function OrdersList(props: ListViewServerProps) {
  const { payload, searchParams } = props
  // Reads every order with overrideAccess: only the orders job (Payload lets any signed-in user open the list,
  // since a buyer may read their own orders)
  if (!can(props.user, 'orders')) {
    return (
      <div className="gutter--left gutter--right" style={{ paddingTop: 48 }}>
        <h1>Немає доступу</h1>
        <p>Замовлення бачать власник і менеджери.</p>
      </div>
    )
  }
  const tab = findTab(one(searchParams?.tab))
  // The Dashboard's extra tabs (Оплата не пройшла, …) appear in the row only while open
  const TABS = ORDER_TABS.filter((t) => !t.extra || t.key === tab.key)
  const q = (one(searchParams?.q) ?? '').trim().slice(0, 80)
  const page = Math.max(1, Number(one(searchParams?.page)) || 1)
  const filters = readOrderFilters((k) => one(searchParams?.[k]))
  const filtered = Object.keys(filters).length > 0

  const where = (t: OrderTab) => orderWhere(t, q, filters)

  const [counts, result, views] = await Promise.all([
    Promise.all(
      TABS.map((t) =>
        payload.count({ collection: 'orders', where: where(t), overrideAccess: true }),
      ),
    ),
    payload.find({
      collection: 'orders',
      where: where(tab),
      sort: '-createdAt',
      limit: PER_PAGE,
      page,
      depth: 0,
      overrideAccess: true,
    }),
    loadSavedViews(payload, props.user, 'orders'),
  ])

  const tracks = await trackParcels(
    result.docs
      .filter((o) => o.delivery?.carrier === 'np' && o.delivery.waybill)
      .map((o) => ({ ttn: o.delivery!.waybill!, phone: o.contact?.phone })),
  ).catch(() => ({}) as Awaited<ReturnType<typeof trackParcels>>)

  const rows: Row[] = result.docs.map((o) => ({
    id: o.id,
    number: o.orderNumber ?? 0,
    date: o.createdAt,
    name: o.contact?.fullName ?? '',
    phone: o.contact?.phone ?? '',
    channel: CHANNELS[(o.source?.channel ?? 'direct') as Channel] ?? '',
    campaign: o.source?.utmCampaign ?? '',
    carrier: CARRIERS[(o.delivery?.carrier ?? 'np') as Carrier]?.label ?? '',
    isNp: o.delivery?.carrier === 'np' && o.delivery?.method !== 'courier',
    city: cityShort(o.delivery?.city),
    courier: o.delivery?.method === 'courier',
    free: !!o.delivery?.free,
    waybill: o.delivery?.waybill ?? '',
    track: o.delivery?.waybill ? (tracks[o.delivery.waybill] ?? null) : null,
    payment: PAYMENTS[(o.payment?.type ?? 'cod') as PaymentType]?.label ?? '',
    paymentStatus: o.paymentStatus ?? 'pending',
    paymentType: o.payment?.type ?? 'cod',
    amount: o.amount ?? 0,
    items: ((o.lines ?? []) as { quantity: number }[]).reduce((s, l) => s + (l.quantity || 0), 0),
    status: o.status ?? 'processing',
  }))

  const link = (changes: Record<string, string | number | null>) => {
    const p = new URLSearchParams()
    const next = { tab: tab.key, q, ...filters, page: 1, ...changes }
    for (const [k, v] of Object.entries(next))
      if (v && !(k === 'tab' && v === 'all') && !(k === 'page' && v === 1)) p.set(k, String(v))
    const s = p.toString()
    return `/admin/collections/orders${s ? `?${s}` : ''}`
  }

  return (
    <div className="orders-list">
      <header className="orders-list__head orders-list__head--row">
        <div>
          <h1>Замовлення</h1>
          <p>Натисніть на номер, щоб відкрити замовлення: етап, дзвінок, оплата, ТТН.</p>
        </div>
        <div className="op-row">
          <a
            className="op-btn"
            href={`/api/orders/export.csv?${new URLSearchParams({ tab: tab.key, q, ...filters })}`}
          >
            Експорт в Excel ({result.totalDocs})
          </a>
          <Link className="op-btn op-btn--primary" href="/admin/orders/new">
            + Нове замовлення
          </Link>
        </div>
      </header>

      <div className="orders-list__bar">
        <nav aria-label="Етапи" className="orders-list__tabs">
          {TABS.map((t, i) => (
            <a
              aria-current={t.key === tab.key ? 'page' : undefined}
              href={link({ tab: t.key })}
              key={t.key}
            >
              {t.label} <span>{counts[i].totalDocs}</span>
            </a>
          ))}
        </nav>
        <ChosenTab />

        <form
          action="/admin/collections/orders"
          className="orders-list__search"
          method="get"
          role="search"
        >
          {tab.key !== 'all' && <input name="tab" type="hidden" value={tab.key} />}
          {Object.entries(filters).map(([k, v]) => (
            <input key={k} name={k} type="hidden" value={v} />
          ))}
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
            placeholder="№, ім’я, телефон, email, місто або ТТН"
            type="search"
          />
          {q && (
            <a aria-label="Скинути пошук" className="orders-list__clear" href={link({ q: null })}>
              ×
            </a>
          )}
        </form>
      </div>

      <ListFilters
        filters={ORDER_FILTERS.map((f) => ({
          key: f.key,
          label: f.label,
          all: f.all,
          value: filters[f.key] ?? '',
          choices: f.choices,
        }))}
      />
      <SavedViews
        current={{
          // From the checked values only (an unknown ?carrier= is not a view)
          query: viewQuery({ tab: tab.key, q, ...filters }, VIEW_KEYS),
          name:
            [
              tab.key !== 'all' && tab.label,
              q && `«${q}»`,
              ...ORDER_FILTERS.map((f) => f.choices.find((c) => c.value === filters[f.key])?.label),
            ]
              .filter(Boolean)
              .join(' · ') || 'Усі замовлення',
        }}
        initial={views}
        list="orders"
        path="/admin/collections/orders"
      />

      <OrdersTable
        empty={
          filtered && !q
            ? {
                title: 'За цими фільтрами — нічого',
                text: 'Змініть фільтр або натисніть «Скинути фільтри».',
              }
            : q
              ? {
                  title: `Нічого не знайшли за «${q}»`,
                  text: 'Перевірте номер чи телефон або шукайте в «Усі».',
                }
              : tab.key === 'all'
                ? {
                    title: 'Замовлень ще немає',
                    text: 'Щойно хтось оформить замовлення на сайті, воно зʼявиться тут.',
                  }
                : { title: `«${tab.label}» — порожньо`, text: 'Тут нічого не чекає на вас.' }
        }
        rows={rows}
      />

      <Pager
        empty="Замовлень немає"
        href={(p) => link({ page: p })}
        page={page}
        perPage={PER_PAGE}
        total={result.totalDocs}
      />
    </div>
  )
}
