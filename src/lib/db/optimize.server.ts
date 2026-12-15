// Keeps SQLite's query planner informed (scale test 2026-12-09, docs/ROADMAP): without statistics SQLite takes any
// equality index as selective — e.g. products.deleted_at (NULL in every row) — and then sorts the whole table for
// «order by created_at limit 10»: 80 ms a product list at 10k products, 0.2 ms with statistics. `PRAGMA optimize`
// gathers what is missing or stale (cheap when nothing changed). Run at start (payload.config onInit), every night
// (job pruneOldData) and after a big import (lib/migration runImport, ANALYZE right away). Postgres keeps its own
// statistics (autovacuum), so this does nothing there. Uses the Payload database adapter's drizzle instance.
import type { Payload } from 'payload'
import { sql } from '@payloadcms/db-sqlite'

const isSqlite = (payload: Payload) => (payload.db as { name?: string }).name === 'sqlite'
type Drizzle = { run: (q: unknown) => Promise<unknown>; all: (q: unknown) => Promise<unknown[]> }
const db = (payload: Payload) => (payload.db as unknown as { drizzle: Drizzle }).drizzle

/** Statistics where missing or stale; `full` = ANALYZE every table now (after a big import). Never throws. */
export async function optimizeDb(payload: Payload, full = false): Promise<void> {
  if (!isSqlite(payload)) return
  try {
    // A database never analysed gets a full ANALYZE (PRAGMA optimize leaves such a database as it is): ~0.2 s at 10k
    // products. Later 0x10002 checks every table, not only the ones this connection has queried, and is quick.
    const never = !(
      await db(payload).all(sql`select 1 from sqlite_master where name = 'sqlite_stat1'`)
    ).length
    await db(payload).run(full || never ? sql`ANALYZE` : sql`PRAGMA optimize=0x10002`)
  } catch (e) {
    payload.logger.warn({ msg: 'SQLite optimize failed', err: e })
  }
}
