// Interest counters (server only): record() adds storefront events to ProductStats — one row per day (Kyiv) and
// product, product 0 = the whole store — with an atomic SQLite upsert, so parallel visitors never lose a count.
// Events: visit (store), view / wishlist / cart (a product; also counted once on the store row as «viewed a
// product» / «added to the cart» by the page), checkout (store). Uses @payloadcms/db-sqlite's sql and the
// adapter's drizzle instance.
import { KYIV_TZ } from '@/lib/dates'
import { sql } from '@payloadcms/db-sqlite'
import type { Payload } from 'payload'

export type TrackEvent = {
  type: 'visit' | 'view' | 'wishlist' | 'cart' | 'checkout' | 'anyView' | 'anyCart'
  product?: number
}

const COLUMN = {
  visit: 'visits',
  view: 'views',
  wishlist: 'wishlist',
  cart: 'cart',
  checkout: 'checkout',
  anyView: 'views',
  anyCart: 'cart',
} as const
const STORE_LEVEL = new Set(['visit', 'checkout', 'anyView', 'anyCart'])

// One formatter for every call: toLocaleDateString(…, { timeZone }) builds a new one each time (~80 µs), which
// made the admin's period pages take seconds over thousands of orders (scale test, docs/scale-test.md).
const KYIV_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: KYIV_TZ })
/** «2026-12-09»: the day in Kyiv. */
export const kyivDay = (d: Date | string | number = Date.now()) => KYIV_DAY.format(new Date(d))

/** Midnight in Kyiv of a «YYYY-MM-DD» day as a Date (+02:00 in winter, +03:00 in summer). */
export function kyivMidnight(day: string): Date {
  const guess = new Date(`${day}T00:00:00Z`)
  const kyiv = new Date(guess.toLocaleString('en-US', { timeZone: KYIV_TZ }))
  const utc = new Date(guess.toLocaleString('en-US', { timeZone: 'UTC' }))
  return new Date(guess.getTime() - (kyiv.getTime() - utc.getTime()))
}

export async function record(payload: Payload, events: TrackEvent[]) {
  const day = kyivDay()
  const db = (payload.db as unknown as { drizzle: { run: (q: unknown) => Promise<unknown> } })
    .drizzle
  for (const e of events.slice(0, 20)) {
    const col = COLUMN[e.type]
    if (!col) continue
    const product = STORE_LEVEL.has(e.type) ? 0 : Math.floor(Number(e.product))
    if (!Number.isInteger(product) || product < 0) continue
    const key = `${day}:${product}`
    // A new row starts with 1 in this counter; an existing one adds 1. The column comes from the fixed map above,
    // the key from the server's date and an integer — nothing from the request text reaches the SQL.
    const cols = ['visits', 'views', 'wishlist', 'cart', 'checkout'] as const
    const values = cols.map((c) => (c === col ? 1 : 0)).join(', ')
    await db.run(
      sql.raw(
        `INSERT INTO product_stats (key, day, product, ${cols.join(', ')}) VALUES ('${key}', '${day}', ${product}, ${values}) ON CONFLICT(key) DO UPDATE SET ${col} = COALESCE(${col}, 0) + 1`,
      ),
    )
  }
}
