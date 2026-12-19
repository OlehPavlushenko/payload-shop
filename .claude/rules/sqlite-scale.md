---
paths:
  - src/lib/**/*.server.ts
  - src/lib/db/**
  - src/lib/catalog/**
  - src/lib/categories/**
  - scripts/**
---

<!-- Performance rules for SQLite and big catalogues (scale test docs/scale-test.md). Loaded when server libraries or scripts are opened. -->

# SQLite and scale

The whole data guide is the database skill; these are the scale rules from it.

- Never read every product through the Local API on a request path. Hot reads go through plain SQL via
  lib/db/sqlite.server (sqliteOf / drizzleOf) with the Local API as the fallback (catalog/scope.server scopeFromSql,
  categories/tree.server productCounts — check with scripts/scale/check-scope.ts).
- A period's orders: lib/orders/periodOrders.server ordersSince. Kyiv days: lib/dates kyivDay / kyivMidnight (one shared
  Intl formatter — never toLocaleDateString({ timeZone }) in a loop); the zone constant is lib/dates KYIV_TZ.
- SQLite needs statistics (lib/db/optimize.server: onInit, nightly, after imports); sorts need an index and a tie-break
  in the same direction. SQL_SLOW_MS=<ms> logs slow statements.
- Cyrillic LIKE in SQLite is case-sensitive: search with the typed / lower / Capitalised / UPPER forms.
- Scripts run with PAYLOAD_PUSH=false (only the dev server syncs the schema); live scripts with OUTBOUND_OFF=1.
- Collections that grow with traffic get a rule in lib/retention.server.
