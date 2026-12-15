---
name: new-collection
description: Checklist for adding a Payload collection, global or admin view to payload-shop (access, menu, retention, history, migrations, import map, SQLite traps, admin guide). Use before creating or renaming one.
---

<!-- The scattered rules for a new collection / global / admin view in one list. -->

# New collection / global / admin view

1. Access: `allow(job)` / `can(user, job)` / `allowField(job)` from src/access/roles.ts; a custom view or list that reads
   with overrideAccess checks the role itself and renders components/admin/NoAccess (components/admin/ui/AdminPage).
2. Menu: one line in lib/admin/menu (section or settings card or «Для розробника»), with `job` (and `feature` if it
   belongs to a switchable app in src/features/catalog.ts).
3. Grows with traffic → a rule in lib/retention.server; admin lists use components/admin/Pager.
4. Edited by people → trackChanges hook (lib/changeLog.server) + the «Історія» edit view.
5. Schema: no `defaultValue` changes later, no `admin.condition` on fields; text in Ukrainian labels.
6. Dev push: a new collection adds a column to payload_locked_documents_rels — stop the server, drop that (empty)
   table, restart. Then `pnpm migrate:create <what>`, read the SQL, commit it with the code;
   `PAYLOAD_PUSH=false pnpm -s migrate:create check` → «No schema changes detected».
7. Admin components → `pnpm payload generate:importmap`; new views (admin.components.views) need a dev restart.
8. docs/ADMIN-GUIDE.md: a section for managers; docs/FEATURES.md: the feature line.

## Gotchas

- Dropping a table and adding one in the same change makes drizzle ask «created or renamed?» in the dev terminal and every request hangs.
- A relationship / upload column on an existing table rebuilds it («index … already exists») — stop, drop if re-importable, restart.
- A rebuild that also adds a column breaks the INSERT … SELECT copy — select NULL for the new column in the migration, test on a copy.
- Hidden fields: admin.hidden / readOnly / a collapsible — never admin.condition (makes required columns nullable → rebuild).
