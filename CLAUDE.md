<!-- Hand-off for Claude: the core rules of payload-shop. Topic rules load by path from .claude/rules; the feature map is docs/FEATURES.md; the plan is docs/ROADMAP.md «Work queue». -->
# payload-shop: a Ukrainian shop on Payload CMS

A cheap, good-looking shop with a ready admin for Ukrainian small businesses (Shopify ruled out: its terms forbid an
own checkout, Nova Poshta branches need Plus, ~0.03% of UA e-commerce). Payload CMS 3.95 + Next.js 16 (Turbopack),
pnpm, SQLite locally (`file:./payload-shop.db`, ignored). Each client runs it on their own VPS. Demo client:
BioHarmony (CHOICE products) on https://bioharmony.com.ua (demo mode, test WayForPay merchant).

## Where things are

- **Feature map: docs/FEATURES.md** — every feature → its files → how to check. Grep it before changing a feature,
  add a line when you add one. Admin guide for managers: docs/ADMIN-GUIDE.md (rendered at /admin/help).
- **Plan: docs/ROADMAP.md «Work queue»** — plans and decisions live there (the user asked: in files, not in memory);
  closed items move to docs/roadmap-done.md. Real keys, client domain / VPS, Postgres / S3 wait for «є клієнт».
- **Rules by area: .claude/rules/** (load themselves when a matching file is opened): schema (migrations, drizzle
  push traps), orders-money, cache-pages, admin, sqlite-scale, css. Read the matching one before a change there.
- **Next 16 docs for our exact version: node_modules/next/dist/docs** (Next writes AGENTS.md pointing there) — read the
  guide before using a Next API you are unsure of; it may differ from training data.
- **Skills:** code-style (before any .ts / .tsx; it names the vendored vercel-react-best-practices and
  vercel-composition-patterns rules and where ours win), database (before fields, queries, SQL, imports, migrations;
  Postgres work also reads the vendored supabase-postgres-best-practices), style-guide (before visible text / UI),
  security (before a login, endpoint, upload, webhook, personal data; /security = the check), new-collection, and the routines /check (before commit / push / deploy), /deploy, /release, /handoff (end of a session).
- **Agents (.claude/agents):** visual-qa (after visible changes), checkout-review (buy path), code-review (diffs), security-check (holes: access, money, data),
  catalog-qa (catalogue / feeds), admin-ux (a new manager does real jobs in the admin; before / after an admin redesign), seo-check (what is indexed, meta, JSON-LD, sitemap), launch-check (before a client goes live), market-analyst, automation-analyst.
  New agent files load at the next session start.
- Git: private https://github.com/OlehPavlushenko/payload-shop, branch main-new. The DB and media are not in git.
- Storefront src/app/(app); admin /admin; clients clients/<client>/ (CLIENT in .env, slots via scripts/theme-link.mjs);
  switchable apps src/features/catalog.ts; AI only through lib/ai.server askAI.

## Commands

- `pnpm dev` → http://localhost:3000 (`/admin`). The user may run it themselves.
- `pnpm typecheck` · `pnpm lint` (0 errors; CI stops on red) · `pnpm test:int` (vitest) · `pnpm test:smoke`
  (Playwright, production build in .next/smoke on :3100 beside dev, ~5 min; SMOKE_SKIP_BUILD=1 reuses the build).
- Schema change: let `pnpm dev` push it → `pnpm migrate:create <what>` → read the SQL → commit it with the code.
- `pnpm shots [--full] /path` screenshots · `pnpm payload generate:importmap` after admin components ·
  `pnpm payload run <script>` with PAYLOAD_PUSH=false for scripts · `pnpm release patch|minor|major`.
- Pre-commit (simple-git-hooks + lint-staged): prettier + eslint on staged files. A Claude hook
  (.claude/hooks/after-edit.mjs) runs them after every Edit / Write. Never skip hooks.

## Never

- push, deploy, send real messages / SMS / e-mails or touch the live DB without the user's word in this conversation;
  live scripts run with OUTBOUND_OFF=1 (the test buyer «Тест Альона» is a real person).
- commit `.env` or keys, print secrets (report keys only as set / empty), put an API key in browser code, send the
  user's e-mail or personal data outside.
- change order status / payment / amount outside server code that checks lib/checkout/stageRules.
- change a field's `defaultValue` or add `admin.condition` on fields (SQLite table rebuilds hang the dev server).
- read every product through the Local API on a request path; import `next/cache` in Payload hooks (use `@/lib/revalidate`).
- suggest Shopify or re-importing from it (the shop lives in Payload; shopify:* scripts are history).

## How to work with this user

- **Shopify is gone (user, 2026-12-06).** The design and data were moved once; the shop lives in Payload now. Don't
  suggest Shopify, re-importing from it or fixing things there; content (photos, products) is edited in our admin.
  The shopify:* / theme:import scripts are history (only for rebuilding a fresh demo DB).
- **Prices = the official choice.ua prices (user, 2026-12-06).** 53 products were set to them (old prices in
  data/prices-before-choice.json); when CHOICE changes a price, ours follows.
- Answer in **Russian** (they write Russian/Ukrainian).
- Their remarks are design ideas, not literal specs: design a fitting composition, then look at every variant
  (desktop and phone, light and dark where relevant) before reporting.
- **Visual check by the visual-qa agent (user, 2026-12-06)**: after any visual change run the project agent
  `visual-qa` (.claude/agents/visual-qa.md: 360 / 402 / 768 / 1440 px, a checklist, defects with screenshots) and fix
  what it finds before telling the user it is done — the user kept finding wrapped words, overlaps and empty strips.
- Other project agents (2026-12-09, .claude/agents): `launch-check` (before a client goes live / after an update:
  keys set or test — never values —, migrations, robots / sitemap, legal pages, demo leftovers, headers, backups),
  `catalog-qa` (products without photo / price / text / category, photos, feeds vs Google / Meta / Rozetka / Prom rules;
  after a catalogue import or a shop move), `checkout-review` (the buy path as a buyer, phone + desktop; after checkout
  or cart changes; never places an order unless told). All read-only, reports in Russian.
  `market-analyst` (2026-12-14, user: «отдельный агент для анализа рынка»): how the shop earns — demand, competitors,
  SEO potential, partner team vs retail, launch plan; web research with sources, report in Russian to docs/market/.
  `automation-analyst` (2026-12-14): what UA businesses want automated, prices, tools, gaps, what to sell (with or
  without a shop); report in Russian to docs/market/.
  New agent files load at the next session start; until then run general-purpose with «act as .claude/agents/<name>.md».
- No layout jumps: states swap into reserved space.
- Commit when a step is done (message says what the user gets).
  - End the message with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
  - `git push` only when asked.
- Never commit `.env` or keys, never print secrets, never put an API key in browser code.
- Keep the user's email and personal data out of anything sent outside.
- Every file starts with a comment saying what it does and what it uses.
- Do the obvious next step; don't ask what the code or sensible defaults can answer.
