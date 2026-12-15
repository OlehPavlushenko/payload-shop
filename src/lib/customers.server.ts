// Buyers for «Клієнти → Покупці» (components/admin/Customers), counted in the database instead of reading every
// order: orders grouped by the phone's digits (else the e-mail, else the order alone), one page of buyers with
// their name / e-mail / city from the latest order that has them and the channel of the first order, plus the
// tiles (buyers, repeat buyers, orders and spend). Cancelled and refunded orders don't count as bought. A search
// matches the name (as typed, Capitalised or UPPER — SQLite lower() knows only Latin letters), the phone digits
// or the e-mail. Values reach the SQL only as bound parameters; the sort is one of two fixed strings.
// Uses @payloadcms/db-sqlite's sql and the adapter's drizzle instance (SQLite; the Postgres option will need a
// look, like lib/analytics.server).
import { sql } from '@payloadcms/db-sqlite'

type SQL = ReturnType<typeof sql>
import type { Payload } from 'payload'

export type BuyerRow = {
  key: string
  name: string
  phone: string
  email: string
  city: string
  orders: number
  spent: number
  cancelled: number
  last: string
  firstChannel: string
  user: number | null
}

export type BuyerTotals = { buyers: number; repeat: number; orders: number; spent: number }

type Db = { all: (q: SQL) => Promise<unknown[]> }

// One row per order with its buyer key
const ORDERS = sql`
  SELECT id, created_at, status, payment_type, payment_status, amount, contact_full_name AS name, contact_phone AS phone, customer_email AS email,
    delivery_city AS city, customer_id AS uid, COALESCE(source_first_channel, source_channel, 'direct') AS ch,
    COALESCE(NULLIF(REPLACE(REPLACE(COALESCE(contact_phone, ''), ' ', ''), '+', ''), ''), NULLIF(customer_email, ''), '#' || id) AS k
  FROM orders`

// Not a purchase: cancelled / refunded, or a card / bank order whose money never came
const DONE = sql`(status IN ('cancelled', 'refunded') OR (payment_type IN ('card', 'bank') AND payment_status IN ('pending', 'failed')))`

const GROUPED = sql`
  SELECT k,
    SUM(CASE WHEN ${DONE} THEN 0 ELSE 1 END) AS orders,
    SUM(CASE WHEN ${DONE} THEN 0 ELSE COALESCE(amount, 0) END) AS spent,
    SUM(CASE WHEN status IN ('cancelled', 'refunded') THEN 1 ELSE 0 END) AS cancelled,
    MAX(created_at) AS last
  FROM o GROUP BY k`

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** The buyer keys a search matches (null = no search). */
function matchSql(q: string): SQL | null {
  const t = q.trim()
  if (!t) return null
  const words = [...new Set([t, t.toLowerCase(), cap(t.toLowerCase()), t.toUpperCase()])].map(
    (w) => `%${w}%`,
  )
  const digits = t.replace(/\D/g, '')
  const parts: SQL[] = words.map((w) => sql`name LIKE ${w} OR email LIKE ${w}`)
  if (digits.length >= 3) parts.push(sql`k LIKE ${`%${digits}%`}`)
  return sql`k IN (SELECT k FROM o WHERE ${sql.join(parts, sql` OR `)})`
}

export async function loadBuyers(
  payload: Payload,
  opts: { q?: string; sort: 'spent' | 'recent'; page: number; perPage: number },
): Promise<{ rows: BuyerRow[]; total: number; totals: BuyerTotals }> {
  const db = (payload.db as unknown as { drizzle: Db }).drizzle
  const match = matchSql(opts.q ?? '')
  const where = match ? sql`WHERE ${match}` : sql``
  const order = opts.sort === 'recent' ? sql`g.last DESC, g.k` : sql`g.spent DESC, g.last DESC, g.k`
  const offset = (Math.max(1, opts.page) - 1) * opts.perPage

  const [totalsRow] = (await db.all(sql`
    WITH o AS (${ORDERS}), g AS (${GROUPED})
    SELECT
      SUM(CASE WHEN orders > 0 THEN 1 ELSE 0 END) AS buyers,
      SUM(CASE WHEN orders > 1 THEN 1 ELSE 0 END) AS repeats,
      COALESCE(SUM(orders), 0) AS orders,
      COALESCE(SUM(spent), 0) AS spent
    FROM g`)) as Record<string, number | null>[]

  const [countRow] = (await db.all(
    sql`WITH o AS (${ORDERS}), g AS (${GROUPED}) SELECT COUNT(*) AS n FROM g ${where}`,
  )) as { n: number }[]

  // The latest non-empty value of a column among the buyer's orders (the first order for the channel)
  const latest = (col: string) =>
    sql.raw(
      `(SELECT o2.${col} FROM o o2 WHERE o2.k = g.k AND COALESCE(o2.${col}, '') <> '' ORDER BY o2.created_at DESC LIMIT 1)`,
    )
  const rows = (await db.all(sql`
    WITH o AS (${ORDERS}), g AS (${GROUPED})
    SELECT g.k AS key, g.orders, g.spent, g.cancelled, g.last,
      ${latest('name')} AS name, ${latest('phone')} AS phone, ${latest('email')} AS email, ${latest('city')} AS city,
      ${latest('uid')} AS uid,
      (SELECT o3.ch FROM o o3 WHERE o3.k = g.k ORDER BY o3.created_at ASC LIMIT 1) AS ch
    FROM g ${where}
    ORDER BY ${order}
    LIMIT ${opts.perPage} OFFSET ${offset}`)) as Record<string, unknown>[]

  return {
    total: Number(countRow?.n ?? 0),
    totals: {
      buyers: Number(totalsRow?.buyers ?? 0),
      repeat: Number(totalsRow?.repeats ?? 0),
      orders: Number(totalsRow?.orders ?? 0),
      spent: Number(totalsRow?.spent ?? 0),
    },
    rows: rows.map((r) => ({
      key: String(r.key),
      name: String(r.name ?? ''),
      phone: String(r.phone ?? ''),
      email: String(r.email ?? ''),
      city: String(r.city ?? ''),
      orders: Number(r.orders ?? 0),
      spent: Number(r.spent ?? 0),
      cancelled: Number(r.cancelled ?? 0),
      last: String(r.last ?? ''),
      firstChannel: String(r.ch ?? 'direct'),
      user: r.uid ? Number(r.uid) : null,
    })),
  }
}
