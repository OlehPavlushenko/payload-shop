// The orders list in the admin, a manager's work table like Shopify's and the BioHarmony dashboard's
// (replaces the collection's default list view; server component): tabs by stage with counts — Усі, Нові,
// Підтверджені, Відправлені, Отримані, Скасовані, plus Не оплачені and Без ТТН — a search by number, name, phone,
// email or ТТН, 25 orders a page, each row with the buyer and phone, where they came from, delivery with the ТТН
// and where the parcel is (Nova Poshta, kept 10 minutes), payment and its status, the sum and the stage. Rows
// are ticked for one action on all (OrdersTable: confirm, ТТН, paid, labels in one PDF). Uses the Payload Local
// API, lib/checkout (options, novaposhta.server), lib/attribution; styles in ./index.scss.
import type { ListViewServerProps } from 'payload'
import type { Where } from 'payload'
import React from 'react'

import { CHANNELS, type Channel } from '@/lib/attribution'
import { trackParcels } from '@/lib/checkout/novaposhta.server'
import { CARRIERS, PAYMENTS, type Carrier, type PaymentType } from '@/lib/checkout/options'

import { OrdersTable, type Row } from './OrdersTable'
import './index.scss'

const PER_PAGE = 25
const live: Where = { status: { not_in: ['cancelled', 'refunded'] } }
const TABS: { key: string; label: string; where: Where | null }[] = [
  { key: 'all', label: 'Усі', where: null },
  { key: 'new', label: 'Нові', where: { status: { equals: 'processing' } } },
  { key: 'confirmed', label: 'Підтверджені', where: { status: { equals: 'confirmed' } } },
  { key: 'shipped', label: 'Відправлені', where: { status: { equals: 'shipped' } } },
  { key: 'completed', label: 'Отримані', where: { status: { equals: 'completed' } } },
  { key: 'cancelled', label: 'Скасовані', where: { status: { in: ['cancelled', 'refunded'] } } },
  { key: 'unpaid', label: 'Не оплачені', where: { and: [live, { paymentStatus: { in: ['pending', 'failed'] } }] } },
  {
    key: 'nottn',
    label: 'Без ТТН',
    where: { and: [{ status: { in: ['processing', 'confirmed'] } }, { or: [{ 'delivery.waybill': { exists: false } }, { 'delivery.waybill': { equals: '' } }] }] },
  },
]

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v) as string | undefined

export async function OrdersList(props: ListViewServerProps) {
  const { payload, searchParams } = props
  const tab = TABS.find((t) => t.key === one(searchParams?.tab)) ?? TABS[0]
  const q = (one(searchParams?.q) ?? '').trim().slice(0, 80)
  const page = Math.max(1, Number(one(searchParams?.page)) || 1)

  const digits = q.replace(/\D/g, '')
  const search: Where | null = q
    ? {
        or: [
          ...(/^\d{1,7}$/.test(q) ? [{ orderNumber: { equals: Number(q) } }] : []),
          { 'contact.fullName': { like: q } },
          { customerEmail: { like: q } },
          { 'delivery.waybill': { like: q } },
          { 'delivery.city': { like: q } },
          ...(digits.length >= 4 ? [{ 'contact.phone': { like: digits.slice(-7).replace(/(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3').trim() } }] : []),
        ],
      }
    : null
  const where = (t: (typeof TABS)[number]): Where => ({ and: [t.where, search].filter(Boolean) as Where[] })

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
      <header className="orders-list__head">
        <div>
          <h1>Замовлення</h1>
          <p>Натисніть на номер, щоб відкрити замовлення: етап, дзвінок, оплата, ТТН.</p>
        </div>
      </header>

      <nav aria-label="Етапи" className="orders-list__tabs">
        {TABS.map((t, i) => (
          <a aria-current={t.key === tab.key ? 'page' : undefined} href={link({ tab: t.key })} key={t.key}>
            {t.label} <span>{counts[i].totalDocs}</span>
          </a>
        ))}
      </nav>

      <form action="/admin/collections/orders" className="orders-list__search" method="get">
        {tab.key !== 'all' && <input name="tab" type="hidden" value={tab.key} />}
        <input aria-label="Пошук" defaultValue={q} name="q" placeholder="№, ім’я, телефон, email, місто або ТТН" type="search" />
        <button className="op-btn" type="submit">
          Знайти
        </button>
        {q && (
          <a className="op-btn op-btn--ghost" href={link({ q: null })}>
            Скинути
          </a>
        )}
      </form>

      <OrdersTable rows={rows} />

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
