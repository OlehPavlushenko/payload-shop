---
paths:
  - src/collections/**
  - src/globals/**
  - src/migrations/**
  - src/payload.config.ts
  - src/plugins/**
  - src/blocks/**/config.ts
---

<!-- Schema rules: migrations and the SQLite / drizzle dev-push traps. Loaded when a collection, global, block config or migration is opened. -->

How to design fields, read, write and migrate in full: the database skill. Below: the traps.

## Database migrations (since 2026-12-03)

- Locally the dev server still pushes the schema. Production never pushes (NODE_ENV=production): clients' shops get
  schema changes only from committed files in `src/migrations` (baseline `20261203_074723_baseline`).
- Workflow: change a collection/field → let `pnpm dev` push it locally → `pnpm migrate:create <what-changed>` → check
  the generated SQL → commit the migration with the code. On a server `pnpm migrate` (deploy/update.sh runs it).
- `pnpm migrate:status` lists them. The local DB has the baseline marked as applied (plus Payload's «dev» row from
  pushing); don't run `pnpm migrate` against the dev DB without a reason — it is for servers and fresh DBs.
- Deploy kit for a client VPS: deploy/ (README in Ukrainian, systemd/pm2, Caddyfile, backup.sh, update.sh,
  rollback.sh); every env var is listed in .env.example. Releases (2026-12-08): `pnpm release patch|minor|major`
  (scripts/release.mjs; pass --trailer with the Co-Authored-By line) → tag → deploy/update.sh <tag> on the VPS (builds
  into .next-build, swaps, health check, auto rollback). *.sh keep LF (.gitattributes). Version in the admin =
  next.config env SHOP_VERSION / SHOP_COMMIT.
- Build on GitHub (2026-12-11): .github/workflows/build.yml compiles (`next build --experimental-build-mode=compile`, no DB,
  no keys; CLIENT / NEXT_PUBLIC_SERVER_URL = repo variables) → artifact next-<sha>; deploy/fetch-build.sh on the VPS
  downloads it (token /etc/shop/github-token, Actions read-only; never print it), relinks .next-build/node_modules
  to ours, then `pnpm build --experimental-build-mode=generate` renders the data pages (update.sh does both; falls
  back to a full build). On SQLite the build renders from a copy of the DB with the new migrations (.build-db.sqlite):
  pages may read new columns before the live DB is migrated (2026-12-13: /account failed on notify_email_pending).
  This VPS: run update.sh as shop with RESTART=: and restart `shop` as root (shop has no sudo) IN THE SAME root command
  (`sudo -u shop env RESTART=: bash update.sh <sha> && systemctl stop shop && rm -rf .next/server/route-cache && systemctl start shop`,
  then health + warm.mjs; update.sh with RESTART=: stops after the swap): after the swap the old process serves the new
  files with errors («(0 , w.N) is not a function») until the restart — polling for the end gave ~25 s of errors and 502, and the warm-up run on the old process cached old pages
  into the new build's route-cache, served as HIT after the restart (2026-12-13).

## Dev schema pitfalls (SQLite + drizzle push in `pnpm dev`)

- Dropping a table and adding one in the same change → drizzle asks "created or renamed?" in the dev server's
  terminal and every request hangs. Empty/drop the old table first (node:sqlite), then let the server push.
- Adding a relationship/upload column to an existing table → drizzle recreates the table and fails with
  "index … already exists"; requests then wait on the lock. Fix: stop the server, drop that table if its data is
  re-importable (or add the column + index by hand), restart, re-run the import.
- Changing a field's `defaultValue` also makes drizzle rebuild the table ("index … already exists", every request
  hangs; seen 2026-12-04 with CatalogGrid perPage). Keep schema defaults and put the new default in code instead.
- `admin.condition` on a field (or its parent group/array) makes required columns nullable → a table rebuild
  («index … already exists»). Hide with `admin.hidden` / `readOnly` / a collapsible instead. Check any field change
  with `PAYLOAD_PUSH=false pnpm -s migrate:create check` («No schema changes detected»).
- Scripts run with `PAYLOAD_PUSH=false`; only the dev server syncs the schema.
- A table rebuild that ALSO adds a column (e.g. a field made optional + a new field) breaks both the dev push and
  `migrate:create`: the copy `INSERT … SELECT "new_col" FROM old` fails («no such column», every request hangs).
  Dev: stop, drop the (empty) table, restart. Migration: select NULL for the new column by hand, test on a copy
  (seen 2026-12-10, product_watches.email).
