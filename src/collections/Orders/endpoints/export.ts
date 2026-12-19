// The orders list as a CSV for Excel (components/admin/OrdersList «Експорт в Excel»):
//   GET  /api/orders/export.csv?tab=&q=&carrier=&pay=&channel=&period= → the list's tab, search and filters, one row per order
// Uses the Payload Local API and ../listQuery.
import { KYIV_TZ } from '@/lib/dates'
import { discountRows } from '@/lib/discounts/orderLines'
import type { Endpoint } from 'payload'

import { can } from '@/access/roles'
import { fail } from '@/lib/api.server'
import { CHANNELS, type Channel } from '@/lib/attribution'
import { PAYMENTS, paymentLabel, stageLabel, type PaymentType } from '@/lib/checkout/options'

import { findTab, orderWhere, readOrderFilters } from '../listQuery'
import type { OrderLine } from '@/lib/checkout/placeOrder.server'

/**
 * GET /api/orders/export.csv?tab=&q=&… → the orders list's tab, search and filters as a CSV for Excel: «;» between columns and
 * a UTF-8 BOM (so Ukrainian Excel opens it right), one row per order with the manager's columns.
 */
const exportCsv: Endpoint = {
  path: '/export.csv',
  method: 'get',
  handler: async (req) => {
    if (!can(req.user, 'orders')) return fail('Немає доступу до замовлень', 403)
    const sp = new URL(req.url ?? '', 'http://x').searchParams
    const { docs } = await req.payload.find({
      collection: 'orders',
      where: orderWhere(
        findTab(sp.get('tab')),
        (sp.get('q') ?? '').trim().slice(0, 80),
        readOrderFilters((k) => sp.get(k)),
      ),
      sort: '-createdAt',
      pagination: false,
      depth: 0,
      overrideAccess: true,
    })
    const cell = (v: unknown) => {
      const s = String(v ?? '')
      return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
    }
    const money = (k?: number | null) => ((k ?? 0) / 100).toFixed(2).replace('.', ',')
    const head = [
      '№',
      'Дата',
      'Етап',
      'Покупець',
      'Телефон',
      'Email',
      'Місто',
      'Доставка',
      'ТТН',
      'Оплата',
      'Стан оплати',
      'Товари',
      'Сума товарів',
      'Промокод',
      'Знижки',
      'Сума знижок',
      'До сплати',
      'Канал',
      'Кампанія',
      'Коментар',
    ]
    const rows = docs.map((o) => [
      o.orderNumber,
      new Date(o.createdAt).toLocaleString('uk-UA', { timeZone: KYIV_TZ }),
      stageLabel(o.status),
      o.contact?.fullName,
      o.contact?.phone,
      o.customerEmail,
      o.delivery?.city,
      o.delivery?.summary,
      o.delivery?.waybill,
      PAYMENTS[(o.payment?.type ?? 'cod') as PaymentType]?.label,
      paymentLabel(o.paymentStatus),
      ((o.lines ?? []) as OrderLine[])
        .map((l) => `${l.title}${l.options ? ` (${l.options})` : ''} × ${l.quantity}`)
        .join(', '),
      money(o.totals?.subtotal),
      o.totals?.discountCode,
      discountRows(o.totals)
        .map((r) => r.label)
        .join(', '),
      money(discountRows(o.totals).reduce((s, r) => s + r.amount, 0)),
      money(o.amount),
      CHANNELS[(o.source?.channel ?? 'direct') as Channel],
      o.source?.utmCampaign,
      o.contact?.comment,
    ])
    const csv = '﻿' + [head, ...rows].map((r) => r.map(cell).join(';')).join('\r\n')
    const date = new Date().toISOString().slice(0, 10)
    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="orders-${date}.csv"`,
      },
    })
  },
}

export const exportEndpoints: Endpoint[] = [exportCsv]
