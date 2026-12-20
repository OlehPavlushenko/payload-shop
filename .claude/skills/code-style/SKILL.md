---
name: code-style
description: payload-shop's ONE way to write code — frontend (Next 16 / React 19 client and server components, hooks, data loading, Tailwind) and backend (Payload 3 endpoints, hooks, Local API, lib/*.server, errors, logging), shared TypeScript, helpers to reuse instead of copying, file size and naming, tooling (lint, prettier, pre-commit). Use BEFORE writing or changing any .ts / .tsx in payload-shop, before a refactor, and when reviewing code. Visual look and copy are in the style-guide skill.
---

# payload-shop code style

One style for the whole project. Chosen 2026-12-15 from docs/code-style-research.md (practices with sources) and
docs/code-style-audit.md (how the code was written). Copy the example files named here; when a rule and old code
disagree, the rule wins and the old code is fixed when you touch it.

## 0. Before you start (keep context)

- Read CLAUDE.md (project hand-off) and the «Work queue» in docs/ROADMAP.md: the refactor plan and its progress live there.
- Find the helper before writing one (§5). A second copy of a helper is a bug.
- Visible change → also the style-guide skill. Done → §8.

## 1. Files

- Every file starts with a comment: what it does, what it uses (all 834 files do — keep it).
- Named exports. `export default` only where Next / Payload need it (page, layout, route config, payload.config).
- Names: components PascalCase.tsx (folder/index.tsx for a component with parts), hooks useXxx.ts, the rest camelCase.ts.
  A client part of a server page: `XxxClient.tsx`.
- Server-only modules end in `.server.ts` (secrets, Payload, node:*). A `'use client'` file never imports a `.server`
  module (tests/int/client-imports checks it). Not `import 'server-only'`: these modules load in `payload run` and vitest.
- Size: aim ≤ 300 lines, lint warns over 400. A long file is split by job (hook / parts / lib), in its own commit,
  without changing behaviour. Shared types of an area live in one file (e.g. lib/checkout/types.ts), not 20 local copies.

## 2. Frontend (React 19, Next 16)

- Server components by default. `'use client'` on the interactive leaf, and give it only the fields it uses.
- Logic in hooks (useBuyBox, useCartDrawer, useProductCard, useCodGuard), views stay thin — clients' theme slots
  reuse the hooks (`@/themes/active/<Slot>`).
- Effects (React Compiler rules are lint errors):
  - derived values are computed in render, not copied into state by an effect;
  - initial state from the URL / props via `useState(() => …)` or `useSearchParams()` (admin) — not setState in an effect;
  - browser values (framed, media query, storage) via `useSyncExternalStore`;
  - reset a part with `key`, never reassign module variables in render (move it into a function);
  - an effect is for subscribing to something outside React (timers, listeners, fetch).
- Loading data in the browser: `useJson(url)` / `api()` from `@/utilities/api` (one fetch wrapper: JSON, error
  message, stale answers dropped). Pattern to copy: components/checkout/useCodGuard.ts (debounce, `live` flag, keep
  the old value until the new answer). Never a bare fetch in useEffect without a stale-answer guard.
- Product pages are ISR: read ?variant / ?option via useProductParams, never useSearchParams() there.
- Mutations: route handlers (`app/(app)/next/**/route.ts`) or Payload endpoints. No Server Actions. One exception,
  on purpose: components/ThemePreview/renderSection (read-only, staff in draft mode) — only an action can return a
  rendered server component to the page builder's preview.
- Tailwind: classes in canonical form (`pnpm tw:canonical`; no class-sorting plugin: prettier-plugin-tailwindcss 0.6 cut the spaces in `${on ? ' is-x' : ''}` and broke classes, 2026-12-15), theme variables not
  hex, buttons `rounded-[var(--btn-radius)]`. Extract a component, not an @apply class. Admin: `op-*` classes
  (components/admin/ui), not inline `style={{}}` for new code.
- No layout jumps: states swap inside reserved space.

## 3. Backend (Payload 3)

- Business rules live in `lib/**` (pure rule: `lib/x.ts` shared with the client and tests, like checkout/stageRules;
  Payload work: `lib/x.server.ts`). Collection hooks and endpoints only call them.
- Endpoint shape (copy collections/Orders/endpoints/manual.ts):
  1. role: `can(req.user, job)` else `fail('…', 403)`;
  2. input: `const body = await jsonBody(req)` + readers `int / str / ids` from `@/lib/api.server`;
  3. call lib;
  4. answer `Response.json(data)`; errors ONLY `fail('Українське повідомлення', status)` → `{ ok: false, message }`.
  Same for Next route handlers. Status: 400 bad input, 401 no login, 403 no right, 404 none, 409 changed meanwhile,
  429 rate limit, 500 bug.
- Endpoints of a collection live in `collections/<X>/endpoints.ts` (or endpoints/<name>.ts); a flat collection /
  global file gets a sibling `<X>.endpoints.ts` (e.g. globals/AiSettings.endpoints.ts). Not inline in the config, not in lib.
- Local API: always write `overrideAccess` and `depth` (usually 0); lists get `select` / `limit` / `pagination: false`.
  Pass `req` to nested calls inside a hook (same transaction), but never `req` together with your own `context`.
  «May be missing»: `findByID({ …, disableErrors: true })` → null, not `.catch(() => null)`.
- A view / list that reads with overrideAccess checks the role itself (components/admin/ui/AdminPage → NoAccess).
- Raw SQL only through `lib/db/sqlite.server` (`sqliteOf(payload)` → client or null on Postgres, with the Local API as
  the fallback). Never read every product through the Local API on a request path. Fields, queries, SQL and
  migrations in full: the database skill.
- Money, stock, certificates, refunds: one queue (`oneAtATime`, giftCards queue, per-order refund lock); SQLite has no
  real transactions. Order state only through lib/checkout/stageRules. Any rule about money / stock / status gets a
  vitest in the same commit.
- Cache from hooks: `@/lib/revalidate` (never `next/cache`); order-driven caches `revalidateTag(tag, 'max')`.
  Must-happen work (e-mails, payments, receipts) goes to jobs or awaited code, not `after()`.
- Schema: no `defaultValue` changes, no `admin.condition` on fields; check `PAYLOAD_PUSH=false pnpm -s migrate:create check`.
- Errors: expected refusals return `{ ok: false, message }`; throw only for bugs. Don't swallow: a `catch` either
  handles the case or logs with `payload.logger.warn/error({ err, … }, 'what failed')`. No console.log in src
  (route handlers too: get payload and use its logger).

## 4. Shared TypeScript

- `type` by default; no `any` (lint error); `@ts-expect-error <reason>` only, never `@ts-ignore`.
- Collection types from `@/payload-types`; narrow with `Pick<>`, don't redeclare.
- Validate what comes from outside (body, query, files, webhooks) once, at the boundary, with the readers in
  `lib/api.server`; inside, trust the types.
- Ukrainian text for people in strings; code, names and comments in English.

## 5. Helpers — use these, never copy them

| Need | Use |
|---|---|
| Endpoint error / body / id | `fail`, `jsonBody`, `int`, `str`, `ids`, `routeId` — `@/lib/api.server` |
| Signed link / token (HMAC of PAYLOAD_SECRET) | `hmac(data, enc)`, `secretHash(purpose)`, `shopSecret()` — `@/lib/sign.server` (throw without the secret) |
| Money for people | `formatUAH` (`@/lib/currency`), admin `uahWhole / uahExact` (`@/lib/admin/format`) |
| Kyiv day / time | `KYIV_TZ` — `@/lib/dates`; `kyivDay` / `kyivMidnight` (`@/lib/dates`), `kyivTime` (`@/lib/admin/format`) |
| Phone | `digits`, `phone380`, `formatPhone` — `@/lib/phone` |
| Ukrainian plural | `pluralUk(n, [one, few, many])` — `@/lib/plural` |
| Raw SQLite | `sqliteOf(payload)` (null off SQLite), `drizzleOf`, `isSqlite` — `@/lib/db/sqlite.server` |
| Browser fetch | `api()` (throws a Ukrainian message), `tryApi()` (`{ ok: false, message }`), `useJson(url)` — `@/utilities/api`; search boxes `useDebounced` — `@/utilities/useDebounced` |
| Server error log | `logError(topic, e)`, `.catch(logTo(topic))` — `@/lib/log.server` (never `console.error` in routes) |
| IP, origin, rate limits | `@/lib/http.server`; site address `@/lib/checkout/origin` |
| Staff-typed URLs | `safeFetch` — `@/lib/safeFetch.server` |
| HTML in e-mails | `esc` — `@/lib/html` |
| Roles | `can / allow / allowField` — `@/access/roles` |

(Every row checked against the exports 2026-12-16.)

## 6. Comments

- Header comment per file; a comment per non-obvious rule saying WHY (a past bug, a Payload / SQLite quirk).
- No commented-out code, no «TODO» without a ROADMAP line.

## 7. Tooling (holds the style by itself)

- `pnpm lint` must be 0 errors (CI build stops on red). Pre-commit (simple-git-hooks + lint-staged): prettier --write
  + eslint on staged files. Don't skip hooks.
- A promise is awaited, returned, or marked `void` (fire-and-forget on purpose, the function catches its own errors):
  `pnpm lint` checks it with the typed rule no-floating-promises (ESLINT_TYPED=1; the edit hook / pre-commit skip it).
- Prettier: single quotes, no semicolons, width 100 (no plugins). Format-only commits go into
  `.git-blame-ignore-revs`.
- New lint rule on old code: turn it on as error with `eslint --suppress-rule <rule>` (old places frozen in
  eslint-suppressions.json), clean them when touched, `--prune-suppressions`.

## 8. Done means checked

1. `pnpm tsc --noEmit`, `pnpm lint`, `pnpm test:int` (a test for new rules / money logic).
2. Refactor of checkout, cart, orders, admin order panel → `pnpm test:smoke`; visible parts → visual-qa agent.
3. Bigger change → the `code-review` agent on the diff before the commit.
4. Commit in Ukrainian (what the user gets; «Рефакторинг: …» for no-behaviour changes), ending with
   `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Push / deploy only when asked.

## 9. Vercel skills and where this project differs

General React / Next rules come from the vendored Vercel skills — read the matching rule file before writing or
refactoring React code: `vercel-react-best-practices` (70 performance rules: waterfalls, bundle, server, re-renders)
and `vercel-composition-patterns` (component APIs: compound components, no boolean-prop piles, React 19 `use()`).
Next 16 itself: its docs for OUR version are in `node_modules/next/dist/docs` (AGENTS.md) — read the guide there
before using an API you're unsure of; training data may be older. Where Vercel's rules and ours differ, ours win:

- `client-swr-dedup`: no SWR — browser loading goes through `api()` / `useJson()` (`@/utilities/api`).
- `server-after-nonblocking`: `after()` only for logs / analytics; e-mails, payments, receipts are awaited or jobs.
- `async-dependencies` (better-all): no new dependency — `Promise.all` with the dependent call chained inside.
- `server-auth-actions`: we don't use Server Actions (route handlers / Payload endpoints, §2); the one read-only
  exception (ThemePreview/renderSection) checks draft mode and the role itself.
- `bundle-dynamic-imports`: server-side next/dynamic doesn't split client code with Turbopack — split in client files.
- `server-cache-lru`: cross-request caches use Next tags (`revalidateTag(tag, 'max')` via `@/lib/revalidate`) so a
  save drops them; an in-memory Map only for data that can't go stale (e.g. NP tracking 10 min).
- `js-*` micro rules: only on hot paths (catalogue, filters, pricing engine), never at the cost of readability.

## Gotchas

- prettier-plugin-tailwindcss 0.6 cut the leading space in `${on ? ' is-x' : ''}` and broke classes (2026-12-15) — no class-sorting plugin.
- The hook after-edit runs prettier on every Edit: re-read a file before a second Edit if the first one changed its wrapping.
- Splitting a client component (2026-12-16, BundleBuilder): the main file lost `'use client'` and the server page
  rendered it as a server component → 500 (React #441) on every /bundle/<slug>; typecheck and lint stay green. Every
  split file that calls hooks starts with `'use client'` after its header comment — check with
  `grep -L "use client" <folder>/*.tsx` before the smoke.
- Adding `'Europe/Kyiv'`, a money format, a plural or a phone rule by hand = a copy; the helpers in §5 exist.
- `jsonBody` returns {} for an empty body — a route that must answer «Порожній запит» keeps its own check.
- Never `import 'server-only'` in *.server.ts: payload run, scripts and vitest load these modules and it throws there.
- `select: { categories: true }` with depth ≥ 1 populates WHOLE category docs (texts, FAQ, blocks) into every card and
  into the HTML for client components: a product page carried 350 KB of RSC data, 192 KB after `populate`
  (2026-12-16). Product / card queries pass `populate: cardPopulate` (`@/components/SearchPanel/query`); a document
  handed whole to a client component gets `populate` for every relation it links.
- `useJson(url)` shows nothing for a new url until it answers (pickers must never offer the previous query's list);
  `keepPrevious` only where an old answer is harmless (a summary line).
