// Raw SQL on the shop's SQLite in one place: whether the database is SQLite and its drizzle client typed for the two
// calls we use (`all` for reads, `run` for writes). Hot paths (catalogue scope, category counts, analytics upserts,
// period orders, fuzzy search, buyers) read with plain SQL there and fall back to the Local API elsewhere (Postgres).
// Server only: Payload's db adapter.
import type { Payload } from 'payload'

export type SqlDb = {
  all: <T = Record<string, unknown>>(query: unknown) => Promise<T[]>
  run: (query: unknown) => Promise<unknown>
}

/** Whether the shop runs on SQLite (the raw SQL here is SQLite dialect). */
export const isSqlite = (payload: Payload) => (payload.db as { name?: string }).name === 'sqlite'

/** The drizzle client of the database (callers that run on SQLite only). */
export const drizzleOf = (payload: Payload) => (payload.db as unknown as { drizzle: SqlDb }).drizzle

/** The drizzle client when the shop runs on SQLite, else null (use the Local API then). */
export const sqliteOf = (payload: Payload): SqlDb | null =>
  isSqlite(payload) ? drizzleOf(payload) : null
