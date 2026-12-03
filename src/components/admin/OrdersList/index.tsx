// The orders list in the admin, a manager's work table like Shopify's and the BioHarmony dashboard's
// (replaces the collection's default list view; server component): tabs by stage with counts — Усі, Нові,
// Підтверджені, Відправлені, Отримані, Скасовані, plus Не оплачені and Без ТТН — a search by number, name, phone,
// email or ТТН (one row with the tabs), 25 orders a page, each row with the buyer and phone, where they came from, delivery with the ТТН
// and where the parcel is (Nova Poshta, kept 10 minutes), payment and its status, the sum and the stage. Rows
// are ticked for one action on all (OrdersTable: confirm, ТТН, paid, labels in one PDF); «Експорт в Excel» downloads
// the tab and search as a CSV (collections/Orders/endpoints). Tabs and search: collections/Orders/listQuery. Uses the Payload Local
// API, lib/checkout (options, novaposhta.server), lib/attribution; styles in ./index.scss.
import type { ListViewServerProps } from 'payload'
import React from 'react'

import { CHANNELS, type Channel } from '@/lib/attribution'
import { trackParcels } from '@/lib/checkout/novaposhta.server'
import { CARRIERS, PAYMENTS, type Carrier, type PaymentType } from '@/lib/checkout/options'

import { findTab, ORDER_TABS, orderWhere } from '@/collections/Orders/listQuery'

import { OrdersTable, type Row } from './OrdersTable'
import './index.scss'

const PER_PAGE = 25
const TABS = ORDER_TABS

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v) as string | undefined

export async function OrdersList(props: ListViewServerProps) {
  const { payload, searchParams } = props
  const tab = findTab(one(searchParams?.tab))
  const q = (one(searchParams?.q) ?? '').trim().slice(0, 80)
  const page = Math.max(1, Number(one(searchParams?.page)) || 1)

  const where = (t: (typeof TABS)[number]) => orderWhere(t, q)

  const [counts, result] = await Promise.all([
    Promise.all(TABS.map((t) => payload.count({ collection: 'orders', where: where(t), overrideAccess: true }))),
    payload.find({
      collection: 'orders',
      where: where(tab),
      sort: '-createdAt',
      limit: PER_PAGE,
      page,
      depth: 0,
      overrideAccess: true,
    }),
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
    city: (o.delivery?.city ?? '').replace(/^(м\.|с\.|смт\.?)\s*/i, '').split(',')[0],
    courier: o.delivery?.method === 'courier',
    free: !!o.delivery?.free,
    waybill: o.delivery?.waybill ?? '',
    track: o.delivery?.waybill ? (tracks[o.delivery.waybill] ?? null) : null,
    payment: PAYMENTS[(o.payment?.type ?? 'cod') as PaymentType]?.label ?? '',
    paymentStatus: o.paymentStatus ?? 'pending',
    amount: o.amount ?? 0,
    items: ((o.lines ?? []) as { quantity: number }[]).reduce((s, l) => s + (l.quantity || 0), 0),
    status: o.status ?? 'processing',
  }))

  const link = (changes: Record<string, string | number | null>) => {
    const p = new URLSearchParams()
    const next = { tab: tab.key, q, page: 1, ...changes }
    for (const [k, v] of Object.entries(next)) if (v && !(k === 'tab' && v === 'all') && !(k === 'page' && v === 1)) p.set(k, String(v))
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
        <a className="op-btn" href={`/api/orders/export.csv?${new URLSearchParams({ tab: tab.key, q })}`}>
          Експорт в Excel ({result.totalDocs})
        </a>
      </header>

      <div className="orders-list__bar">
        <nav aria-label="Етапи" className="orders-list__tabs">
          {TABS.map((t, i) => (
            <a aria-current={t.key === tab.key ? 'page' : undefined} href={link({ tab: t.key })} key={t.key}>
              {t.label} <span>{counts[i].totalDocs}</span>
            </a>
          ))}
        </nav>

        <form action="/admin/collections/orders" className="orders-list__search" method="get" role="search">
          {tab.key !== 'all' && <input name="tab" type="hidden" value={tab.key} />}
          <svg aria-hidden fill="none" height="16" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" width="16">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input aria-label="Пошук" defaultValue={q} name="q" placeholder="№, ім’я, телефон, email, місто або ТТН" type="search" />
          {q && (
            <a aria-label="Скинути пошук" className="orders-list__clear" href={link({ q: null })}>
              ×
            </a>
          )}
        </form>
      </div>

      <OrdersTable
        empty={
          q
            ? { title: `Нічого не знайшли за «${q}»`, text: 'Перевірте номер чи телефон або шукайте в «Усі».' }
            : tab.key === 'all'
              ? { title: 'Замовлень ще немає', text: 'Щойно хтось оформить замовлення на сайті, воно зʼявиться тут.' }
              : { title: `«${tab.label}» — порожньо`, text: 'Тут нічого не чекає на вас.' }
        }
        rows={rows}
      />

      <footer className="orders-list__pages">
        <span>
          {result.totalDocs ? `${(page - 1) * PER_PAGE + 1}–${(page - 1) * PER_PAGE + rows.length} з ${result.totalDocs}` : 'Замовлень немає'}
        </span>
        <span>
          {result.hasPrevPage && (
            <a className="op-btn op-btn--ghost" href={link({ page: page - 1 })}>
              ← Назад
            </a>
          )}
          {result.hasNextPage && (
            <a className="op-btn" href={link({ page: page + 1 })}>
              Далі →
            </a>
          )}
        </span>
      </footer>
    </div>
  )
}
