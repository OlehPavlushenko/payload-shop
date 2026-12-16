// The admin's quick search on the server (GET /next/admin-search, components/admin/CommandPalette): up to 5 orders
// (by number, phone in any form, buyer’s name or e-mail, ТТН), 5 products (title or SKU, drafts too) and 5 buyers
// (lib/customers.server: name, phone, e-mail) — each group only for a role that may see it (access/roles: orders and
// buyers need «orders», products any staff). Orders are read with plain SQL on SQLite (the phone compared without
// spaces, the exact number first) and through the Local API elsewhere; products through the Local API with `select`,
// depth 0. Answers already formatted for the list (lib/admin/format, lib/checkout/options). Rules: ./search.
import type { Payload, Where } from 'payload'
import { sql } from '@payloadcms/db-sqlite'

import { can } from '@/access/roles'
import { uahWhole, kyivDate } from '@/lib/admin/format'
import { C } from '@/lib/admin/menu'
import { stageLabel, stageTone, type Tone } from '@/lib/checkout/options'
import { loadBuyers } from '@/lib/customers.server'
import { sqliteOf } from '@/lib/db/sqlite.server'

import { parseQuery, type SearchQuery } from './search'

export type SearchHit = {
  href: string
  title: string
  /** The second line: phone, ТТН, date / SKU / orders and spend. */
  meta: string
  /** On the right: the sum or the price. */
  side?: string
  /** A small pill: the order’s stage, «Чернетка». */
  badge?: { label: string; tone: Tone }
}

export type SearchResult = { orders: SearchHit[]; products: SearchHit[]; customers: SearchHit[] }

const LIMIT = 5

type OrderRow = {
  id: number
  orderNumber?: number | null
  name?: string | null
  phone?: string | null
  waybill?: string | null
  status?: string | null
  amount?: number | null
  createdAt?: string | null
}

const orderHit = (o: OrderRow): SearchHit => ({
  href: `${C}/orders/${o.id}`,
  title: `№${o.orderNumber ?? o.id}${o.name ? ` · ${o.name}` : ''}`,
  meta: [o.phone, o.waybill && `ТТН ${o.waybill}`, kyivDate(o.createdAt)]
    .filter(Boolean)
    .join(' · '),
  side: uahWhole(o.amount),
  badge: o.status ? { label: stageLabel(o.status), tone: stageTone(o.status) } : undefined,
})

/** The orders a query matches, the exact number first, then the newest. */
async function findOrders(payload: Payload, q: SearchQuery): Promise<SearchHit[]> {
  const db = sqliteOf(payload)
  if (db) {
    const like = (s: string) => `%${s}%`
    const parts = [
      ...(q.number !== null ? [sql`order_number = ${q.number}`] : []),
      ...(q.phone
        ? [
            sql`REPLACE(REPLACE(COALESCE(contact_phone, ''), ' ', ''), '+', '') LIKE ${like(q.phone)}`,
          ]
        : []),
      ...(q.waybill ? [sql`delivery_waybill LIKE ${like(q.waybill)}`] : []),
      ...q.forms.map((f) => sql`contact_full_name LIKE ${like(f)}`),
      sql`customer_email LIKE ${like(q.text.toLowerCase())}`,
    ]
    const rows = await db.all<OrderRow>(sql`
      SELECT id, order_number AS orderNumber, contact_full_name AS name, contact_phone AS phone,
        delivery_waybill AS waybill, status, amount, created_at AS createdAt
      FROM orders WHERE ${sql.join(parts, sql` OR `)}
      ORDER BY CASE WHEN order_number = ${q.number ?? -1} THEN 0 ELSE 1 END, created_at DESC, id DESC
      LIMIT ${LIMIT}`)
    return rows.map(orderHit)
  }
  // Postgres and others: the same conditions through the Local API (its `like` ignores case there)
  const or: Where[] = [
    ...(q.number !== null ? [{ orderNumber: { equals: q.number } }] : []),
    ...(q.waybill ? [{ 'delivery.waybill': { like: q.waybill } }] : []),
    // Phones are kept as «+380 67 123 45 67»: the last 7 digits as «123 45 67» (like orders/listQuery)
    ...(q.phone && q.phone.length >= 7
      ? [
          {
            'contact.phone': {
              like: q.phone.slice(-7).replace(/(\d{3})(\d{2})(\d{2})$/, '$1 $2 $3'),
            },
          },
        ]
      : []),
    { 'contact.fullName': { like: q.text } },
    { customerEmail: { like: q.text } },
  ]
  const { docs } = await payload.find({
    collection: 'orders',
    where: { or },
    sort: '-createdAt',
    limit: LIMIT,
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: {
      orderNumber: true,
      contact: true,
      delivery: true,
      status: true,
      amount: true,
      createdAt: true,
    },
  })
  return docs.map((o) =>
    orderHit({
      id: o.id,
      orderNumber: o.orderNumber,
      name: o.contact?.fullName,
      phone: o.contact?.phone,
      waybill: o.delivery?.waybill,
      status: o.status,
      amount: o.amount,
      createdAt: o.createdAt,
    }),
  )
}

/** Products by title or SKU (drafts too: a manager looks for what they are preparing). */
async function findProducts(payload: Payload, q: SearchQuery): Promise<SearchHit[]> {
  const { docs } = await payload.find({
    collection: 'products',
    where: { or: q.forms.flatMap((f): Where[] => [{ title: { like: f } }, { sku: { like: f } }]) },
    sort: 'title',
    limit: LIMIT,
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: { title: true, sku: true, priceInUAH: true, _status: true },
  })
  return docs.map((p) => ({
    href: `${C}/products/${p.id}`,
    title: p.title,
    meta: p.sku ? `Артикул ${p.sku}` : '',
    side: p.priceInUAH ? uahWhole(p.priceInUAH) : undefined,
    badge: p._status === 'draft' ? { label: 'Чернетка', tone: 'muted' } : undefined,
  }))
}

/** Buyers (grouped from the orders by phone, lib/customers.server; SQLite only) — open their orders. */
async function findCustomers(payload: Payload, q: SearchQuery): Promise<SearchHit[]> {
  if (!sqliteOf(payload)) return []
  const { rows } = await loadBuyers(payload, { q: q.text, sort: 'recent', page: 1, perPage: LIMIT })
  return rows.map((b) => {
    const key = b.phone.replace(/\D/g, '') || b.email
    return {
      href: `${C}/orders?q=${encodeURIComponent(key)}`,
      title: b.name || b.phone || b.email,
      meta: [b.phone, b.email].filter(Boolean).join(' · '),
      side: b.orders ? uahWhole(b.spent) : undefined,
    }
  })
}

/** Everything the user may see that the query matches (empty groups for a role without the job). */
export async function adminSearch(
  payload: Payload,
  user: unknown,
  raw: string,
): Promise<SearchResult> {
  const q = parseQuery(raw)
  const none: SearchHit[] = []
  if (!q.text) return { orders: none, products: none, customers: none }
  const orders = can(user, 'orders')
  const [o, p, c] = await Promise.all([
    orders ? findOrders(payload, q) : none,
    can(user, 'staff') ? findProducts(payload, q) : none,
    orders && q.text.length >= 2 ? findCustomers(payload, q) : none,
  ])
  return { orders: o, products: p, customers: c }
}
