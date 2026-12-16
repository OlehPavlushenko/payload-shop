---
name: database
description: payload-shop's ONE way to work with data — designing collection fields (types, relations, indexes, arrays vs. collections), reading through the Local API (overrideAccess, depth, select, populate, limits, N+1), writing (hooks, context, req, money / stock queues instead of transactions), raw SQL on SQLite (lib/db/sqlite.server with a Local API fallback), migrations, speed (indexes, statistics, slow log) and keeping the code ready for Postgres. Use BEFORE adding or changing a collection / global / field, writing a query or SQL, an import or a migration, and when a page or endpoint is slow.
---

<!-- Data skill: how payload-shop designs, reads, writes and migrates data on Payload 3 + SQLite (Postgres later). Uses .claude/rules/schema.md, sqlite-scale.md, orders-money.md and the vendored supabase-postgres-best-practices. -->

# payload-shop: data

The database is Payload's: collections and globals become tables through drizzle. Now SQLite
(`@payloadcms/db-sqlite`, one file, WAL, busyTimeout 10 s, payload.config.ts). A big client gets Postgres
(ROADMAP «Postgres option»): same code, another adapter, so everything here must work on both. Code style for the TS
around it is in the code-style skill; the traps that already bit us are in .claude/rules/schema.md and
sqlite-scale.md (they load when those files are opened; read them before a schema change anyway).

## 1. Designing fields

- A thing with its own life (orders, reviews, subscribers) → a collection; one settings page → a global. New one: the
  new-collection skill (access, menu, retention, history, migration, import map).
- Field names camelCase; columns become snake_case (`priceInUAH` → `price_in_u_a_h`); raw SQL uses the column names.
- `index: true` on every field used in a `where` or a `sort` on a request path or a nightly job (slug, status,
  customer email / phone, dates you filter by); `unique: true` where two rows must never share it (slug, code). A sort
  needs an index and a tie-break (`-createdAt`, then id) in the same direction.
- `relationship` for a link to another doc (`hasMany` makes a `_rels` table — fine). A growing list of things that
  belong to a doc (order events, messages, logs) → its own collection pointing back, not an `array` field: every array
  is a child table rewritten on each save of the parent.
- `json` only for data never filtered on (a snapshot, provider answers). If you will `where` on it, it is a field.
- Money: integer-safe numbers in UAH as the existing fields do (`priceInUAH`); never floats summed in SQL for money —
  totals are computed in lib (orders-money rule).
- Dates: Payload `date` fields (ISO strings in SQLite, timestamptz in Postgres). Kyiv days through lib/dates KYIV_TZ /
  analytics kyivDay, never the server's zone.
- Never change a field's `defaultValue` and never add `admin.condition` (SQLite rebuilds the table, the dev server
  hangs — schema rule). Put a new default in code; hide with `admin.hidden` / `readOnly`.

## 2. Reading (Local API)

- Write out `overrideAccess` and `depth` on every call (Payload's defaults are true and 2). In an endpoint that acts
  for a buyer: `overrideAccess: false, user: req.user`. Server pages that show public data: `overrideAccess: false`.
- Ask only for what you use: `select: { title: true, slug: true }`; linked docs narrowed with `populate`
  (`cardPopulate` from components/SearchPanel/query for product cards). A linked category at depth 1 drags its texts,
  FAQ and blocks into the page HTML (fixed 2026-12-16: product page data 350 → 192 KB).
- `depth: 0` when you only need ids. Every query has a `limit`; `pagination: false` / `limit: 0` only for sets that
  are small by nature (settings lists, one order's lines), never products, orders, reviews, buyers.
- Never read every product on a request path (thousands on a big client). Counts: `payload.count`. Catalogue scope,
  category counts, analytics, period orders, fuzzy search: the SQL helpers (sqlite-scale rule).
- N+1: no Local API call inside a loop over docs. Collect the ids, one `find({ where: { id: { in: ids } } })`, a Map.
- Independent reads in parallel (`Promise.all`); a doc that may be missing: `findByID({ …, disableErrors: true })` →
  null (not `.catch(() => null)`), or `find` with `limit: 1`.
- Cached pages read through Next tags (cache-pages rule); never `next/cache` inside Payload hooks (`@/lib/revalidate`).

## 3. Writing

- Hooks call other Local API operations with `req` passed on (same request, same user, Postgres transaction later).
  To skip a hook's re-entry use `context: { … }` (`disableRevalidate`, `chatSkip`) — a call gets `req` or your own
  `context`, never both (code-style §3); never a module-level flag.
- Bulk changes: `payload.update({ collection, where, data })` in one call, or batches of 100–500 with a log line.
  Imports and scripts run with `PAYLOAD_PUSH=false` and write in batches.
- SQLite has no real transactions across Payload calls. Money, stock and gift-card balances go through their one-at-a-
  time queues (lib/stock.server, giftCards.server, refund.server) — orders-money rule. Order status / payment / amount
  only through lib/checkout/stageRules in server code.
- After a write that a page shows: revalidate the tag through `@/lib/revalidate`.
- Deleting: prefer a status / archive field for anything a buyer or an order points to; data retention jobs say how
  long logs live (new-collection skill).

## 4. Raw SQL (only on hot paths)

- Only through lib/db/sqlite.server: `const db = sqliteOf(payload)`; if `null` (Postgres) fall back to the Local API.
  `drizzleOf` only in code that already runs on SQLite.
- Values always through drizzle's `sql` template (`sql\`… where slug = ${slug}\``), never by string concatenation.
  Table / column names come from our code, never from a request.
- Reads `db.all<T>(sql…)`, writes `db.run(sql…)`. Keep SQLite-only syntax (json_extract, `||`, date()) inside the
  SQLite branch; a Postgres client gets the Local API path until a Postgres query is written and tested.
- Slow? `SQL_SLOW_MS=<ms>` logs slow statements; `EXPLAIN QUERY PLAN` the query; add the index (a field with
  `index: true` → migration); statistics are refreshed by lib/db/optimize.server (on start, nightly, after imports).

## 5. Migrations

- Change the field → let `pnpm dev` push it locally → `pnpm migrate:create <what>` → read the SQL → commit it with the
  code. Check any field change with `PAYLOAD_PUSH=false pnpm -s migrate:create check` («No schema changes detected»).
- Read the generated SQL for a table rebuild (`__new_` table + `INSERT … SELECT`): a rebuild that also adds a column
  needs `NULL` selected for it by hand — test on a copy of the DB (schema rule).
- Servers never push; update.sh runs `pnpm migrate`. The build renders pages from a migrated copy, so a new column is
  read before the live DB has it — the migration must be safe for the old code too (add, then use; drop later).
- Migrations are dialect-specific: a client moved to Postgres gets a Postgres baseline (`migrate:create` on Postgres)
  and the data move script; its schema work then follows the vendored supabase-postgres-best-practices skill.

## 6. Postgres readiness (check when writing any query)

- No SQLite-only behaviour outside the `sqliteOf` branch: `like` is case-insensitive for ASCII on SQLite and
  case-sensitive on Postgres — use Payload's `like` / `contains` operators (the adapter handles it) or `lower()` both.
- Don't rely on row order without `sort`; don't rely on ids being numbers in a range.
- RLS from the Supabase skill does not apply: access control is Payload's `access` functions. Its index, N+1,
  pagination, locking and connection rules do apply on Postgres.

## Gotchas

- A whole collection read «just for a count» or «to find one» — the first thing that breaks at 5 000 products.
- `depth: 2` (the default) on a product with variants, categories and related products made a 350 KB page payload.
- A field rename is a drop + add for drizzle: data is lost unless the migration copies it. Rename by adding the new
  field, copying in a script, removing the old one in a later release.
- Two processes pushing the schema on one SQLite file (dev server + an import) race and corrupt the push: scripts run
  with `PAYLOAD_PUSH=false`.
- `select` without the fields a hook or a component reads gives `undefined`, not an error — check every reader.
