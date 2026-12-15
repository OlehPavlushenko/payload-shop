// The orders of a period for the admin's numbers (home components/admin/Dashboard and «Аналітика»): only the fields
// they count — amount, stage, payment state and type, city, channel, the lines snapshot, what was refunded, the date.
// On SQLite one plain query (the Local API took ~1 s for 8 000 orders: it walks every field and array of each
// order; scale test 2026-12-09, docs/scale-test.md); elsewhere, or if the query fails after a schema change, the
// Local API with a select. Server only; uses @payloadcms/db-sqlite's sql and the Payload Local API.
import { sql } from '@payloadcms/db-sqlite'
import type { Payload, Where } from 'payload'

import type { OrderLine } from '@/lib/checkout/placeOrder.server'
import type { Order } from '@/payload-types'

export type PeriodOrder = {
  id: number
  amount: number | null
  status: Order['status']
  /** why a cancelled order was cancelled («refused» = the parcel was left at the post office) */
  cancelReason: Order['cancelReason'] | null
  paymentStatus: Order['paymentStatus']
  createdAt: string
  lines: OrderLine[] | null
  payment: { type: NonNullable<Order['payment']>['type'] | null }
  delivery: { city: string | null }
  source: { channel: NonNullable<Order['source']>['channel'] | null }
  /** One entry with the refunded sum (kopecks), so lib/checkout/refund.server refundedSum reads it as an order's. */
  refunds: { money: number }[]
}

type Drizzle = { all: (q: unknown) => Promise<Record<string, unknown>[]> }
const SKIPPED = ['cancelled', 'refunded'] as const

/** Orders created at or after `fromIso`, newest first; `counted` leaves out cancelled and refunded ones. */
export async function ordersSince(
  payload: Payload,
  fromIso: string,
  { counted = false } = {},
): Promise<PeriodOrder[]> {
  if ((payload.db as { name?: string }).name === 'sqlite') {
    try {
      const db = (payload.db as unknown as { drizzle: Drizzle }).drizzle
      const skip = counted ? sql` and o.status not in ('cancelled', 'refunded')` : sql``
      const rows =
        await db.all(sql`select o.id, o.amount, o.status, o.cancel_reason as cr, o.payment_status as ps, o.created_at as at, o.lines,
        o.payment_type as pt, o.delivery_city as city, o.source_channel as ch,
        (select coalesce(sum(r.money), 0) from orders_refunds r where r._parent_id = o.id) as refunded
        from orders o where o.created_at >= ${fromIso}${skip} order by o.created_at desc`)
      return rows.map((r) => ({
        id: Number(r.id),
        amount: r.amount == null ? null : Number(r.amount),
        status: (r.status ?? null) as Order['status'],
        cancelReason: (r.cr ?? null) as Order['cancelReason'],
        paymentStatus: (r.ps ?? null) as Order['paymentStatus'],
        createdAt: String(r.at),
        lines: parseLines(r.lines),
        payment: { type: (r.pt ?? null) as PeriodOrder['payment']['type'] },
        delivery: { city: (r.city as string | null) ?? null },
        source: { channel: (r.ch ?? null) as PeriodOrder['source']['channel'] },
        refunds: Number(r.refunded) ? [{ money: Number(r.refunded) }] : [],
      }))
    } catch (e) {
      payload.logger.warn({ err: e }, '[periodOrders] SQL read failed, using the Local API')
    }
  }
  const where: Where = counted
    ? {
        and: [{ createdAt: { greater_than_equal: fromIso } }, { status: { not_in: [...SKIPPED] } }],
      }
    : { createdAt: { greater_than_equal: fromIso } }
  const { docs } = await payload.find({
    collection: 'orders',
    where,
    sort: '-createdAt',
    pagination: false,
    depth: 0,
    overrideAccess: true,
    select: {
      amount: true,
      status: true,
      cancelReason: true,
      paymentStatus: true,
      createdAt: true,
      lines: true,
      payment: true,
      delivery: true,
      source: true,
      refunds: true,
    },
  })
  return docs.map((o) => ({
    id: o.id,
    amount: o.amount ?? null,
    status: o.status ?? null,
    cancelReason: o.cancelReason ?? null,
    paymentStatus: o.paymentStatus ?? null,
    createdAt: o.createdAt,
    lines: (o.lines as OrderLine[] | null) ?? null,
    payment: { type: o.payment?.type ?? null },
    delivery: { city: o.delivery?.city ?? null },
    source: { channel: o.source?.channel ?? null },
    refunds: (o.refunds ?? []).map((r) => ({ money: r.money ?? 0 })),
  }))
}

function parseLines(v: unknown): OrderLine[] | null {
  if (Array.isArray(v)) return v as OrderLine[]
  if (typeof v !== 'string' || !v) return null
  try {
    return JSON.parse(v) as OrderLine[]
  } catch {
    return null
  }
}
