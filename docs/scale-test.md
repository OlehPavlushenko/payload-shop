# Scale test: 10 000+ products

How the shop behaves with a big catalogue, and how to check it again after changes. It runs on its own copy of the
database (`data/scale/shop.db`), never on the dev one.

## Run it

```bash
pnpm scale seed 10000   # copy payload-shop.db → data/scale/shop.db, generate a YML of 10 000 products and import it
                        # with the «Переїзд» code (~18 min), add photos and filter values, create the test staff
pnpm scale serve        # production build into .next/scale, started on http://localhost:3300 (≈2 min to build)
pnpm scale orders 30000 # N made-up orders over a year (≈5 s; re-runnable: replaces its own, numbers from 500000)
pnpm scale bench        # time the storefront, the API and the admin → table + data/scale/bench.json
pnpm scale load 20 60   # 20 shoppers clicking at once for 60 s → per-kind p50/p95/p99, errors → data/scale/load-20.json
node scripts/scale/browse.mjs  # a buyer's walk in Chrome, phone 390 + desktop 1440 → data/scale/browse/ (table + shots)
```

- `pnpm scale bench` with a word after it runs only the lines whose label contains that word.
- The admin on :3300 uses the smoke-test admin (tests/smoke/env.ts).
- The scale server logs every SQL statement slower than 40 ms («[slow sql] …»). In any server, `SQL_SLOW_MS=<ms>` turns
  on the same log.
- `payload run scripts/scale/profile-orders.ts` checks the admin's SQL read of a period's orders
  (lib/orders/periodOrders.server) against the Local API: the same orders, fields and refunded sums.
- A scale DB made before a schema change misses its columns (`PAYLOAD_PUSH=false` everywhere here): apply the new
  migrations' SQL to it, or seed again.
- `payload run scripts/scale/check-scope.ts` (any `DATABASE_URL`) checks two fast paths against the Local API:
  - the catalogue's SQL read;
  - the admin's category counts.

## The catalogue

`scripts/scale/make-yml.mjs` builds a made-up beauty and supplements shop. The same file comes out every time.

- 10 000 products, 11 322 offers (8 % have 2–4 volume variants).
- A 3-level category tree, with 60 brands.
- Prices, old prices and stock (7 % sold out), plus characteristics.

The importer brings no photos, because it only downloads public URLs. `scale seed` gives each product 1–3 of the shop's
own photos, and sets «Для чого», «Форма» and «Особливості».

## Results (2026-12-09, 10 063 products, SQLite, Windows laptop)

Before and after are warm times. «Before» is the first run; «after» comes after the fixes below.

| Page | Before | After |
|---|---|---|
| /shop (all products, filters) | 2 045 ms | 272 ms |
| /shop with filters | 2 047 ms | 183 ms |
| /shop?page=40 («Показати ще» ×40) | 2 629 ms, 8 MB | 616 ms, 3.3 MB (stops at 15 pages) |
| Category with 316 products | 230 ms | 218 ms |
| Product page | 160 ms | 143 ms |
| Header search / search page | 60 / 215 ms | 58 / 197 ms |
| sitemap.xml / Google feed (cached; first build) | 56 / 164 ms | 53 / 162 ms (2.3 s / 4.9 s) |
| API product list, 10 rows | 392 ms | 16–23 ms |
| Admin: product list | 2 823 ms | 131 ms |
| Admin: «Категорії й бренди» | 1 714 ms | 262 ms |
| Import of 10 000 products («Переїзд») | — | 18 min (9 products/s), 0 failed |

## What was slow and why

1. **SQLite had no statistics.**
   - What happened: with no stats, SQLite picks the `deleted_at` index for «not in the trash». Every row matches, so it
     then sorts the whole table.
   - Cost: 80 ms → 0.2 ms per list query.
   - Fix: `lib/db/optimize.server`. It runs ANALYZE on a database that has never been analysed, then
     `PRAGMA optimize` at start and every night, and ANALYZE right after an import.
2. **The catalogue's sort tie-breaker went the other way** (`createdAt desc, id asc`).
   - What happened: the index couldn't be read in that order, so SQLite computed every product's arrays and then sorted
     them.
   - Fix: the id now follows the sort's direction. The title and the price are indexed (migration
     `product_sort_indexes`).
3. **The filter scope read every product through the Local API** (~2 s: every array, every field hook, for 10k rows).
   - Fix: on SQLite it is now four plain SQL queries (`lib/catalog/scope.server` scopeFromSql). The Local API is the
     fallback for search pages, for Postgres, and if the SQL fails.
   - The result is shared for 20 s between pages and the facets endpoint (keptScope).
4. **«Категорії й бренди» read every product to count them per category.**
   - Fix: one `GROUP BY` (`lib/categories/tree.server` productCounts).
5. **«Показати ще» stacked up to 50 pages (1 200 cards).**
   - Fix: it now stops at 15 pages with the hint «звузьте вибір фільтрами».
6. **The importer failed on categories** whose top level matched one of our own categories of another kind by name.
   - Fix: such a category now stays at the top, and a title match never takes a brand.

## Second round (2026-12-09 evening): 30 000 orders, many shoppers at once, a real browser

The same 10 063 products plus 30 000 orders over a year (7 500 buyers, 80 % of orders guests', as in real shops).

| Page | With 30k orders | After the fixes |
|---|---|---|
| Admin: «Аналітика» (30 days) | 5 131 ms, 1.5 MB | 511 ms, 623 KB |
| Admin: home | 1 573 ms | 556 ms |
| Admin: orders list | 676 ms | 481 ms |
| API product list (any signed-in request) | 213 ms | 20 ms |
| Product page, first view (co-purchases counted from the orders) | 3 033 ms | 188 ms |

What was slow:

1. **The Kyiv date per order.** `toLocaleDateString(…, { timeZone })` builds a formatter each call (~80 µs); the admin
   pages call it tens of thousands of times. Now one shared formatter (lib/analytics.server kyivDay): 4.2 s → 0.1 s
   per 50 000 calls.
2. **Reading a period's orders through the Local API** (~1.7 s for 7 000 orders: it walks every field and array).
   Now lib/orders/periodOrders.server ordersSince: one SQL query on SQLite (~170 ms), the Local API elsewhere. Used by
   the admin home, «Аналітика», co-purchases («Купують разом») and «Купили N разів».
3. **Every signed-in request loaded the user's orders** (the users «orders» join) by walking all orders by date:
   guests' orders have no customer, so SQLite ignored that index. A (customer, createdAt) index (migration
   `orders_customer_date_index`): 235 ms → 1 ms.
4. **Any order change dropped the «Купують разом» / «Купили N разів» caches at once**, so the next product page
   re-read a year of orders (3 s). Now they are marked stale (`revalidateTag(…, 'max')`): the old numbers are served
   and recounted in the background.
5. **«Аналітика» listed every product with any activity** (≈10 000 rows, each product's photo read). Now the table
   holds the 100 leaders of each column (a few hundred rows) and says how many it shows.

Many shoppers at once (`pnpm scale load`, every request right after the last, no pauses):

| Shoppers | Requests / s | p50 | p95 | Errors |
|---|---|---|---|---|
| 20 | 8.4 | 2.7 s | 4.3 s | 0 |
| 50 | 8.4 | 6.5 s | 13 s | 0 |

- Nothing failed and SQLite never locked; the ceiling is one Node process rendering each page on the server:
  ~120–150 ms of CPU for a product or catalogue page. 8 pages a second ≈ 30 000 page views an hour, many times
  what a small shop gets (a real visitor reads for 10–30 s between clicks).
- The lever when a shop needs more: cache the product page (it is rendered for every request; blog posts and pages are
  already cached and refreshed on save) — see docs/ROADMAP.md. Running several processes is not an option as is:
  rate limits and the stock queue live in the process (deploy/ecosystem.config.cjs).

In the browser (scripts/scale/browse.mjs, Chrome, quiet server):

- /shop with 10 063 products loads in 0.6–1.2 s; the filter sheet on a phone counts every option (29 buttons) and
  the purpose filter applies in ~1 s, the price slider in ~1.6 s.
- «Показати ще»: phones 20 presses → 252 cards (0.1–0.9 s each, page memory ≤ 70 MB); desktop 14 presses
  → 360 cards (0.6–1 s each), then it stops with «звузьте вибір». Scrolling stays at 60 frames a second.
- Header search «крем»: 481 products, the list ~0.9 s after the last letter. Product → cart → /checkout work.

## Round 3 (2026-12-09 night): the product page cached, search with typos

- The product page is cached HTML (ISR, lib/productPages.server drops it on every related save): 9–15 ms a cached
  page instead of ~140 ms. Already cached pages, 20 shoppers at once: 144 pages a second (p50 154 ms) instead of ~8.
  The first visit of a page costs ~0.26 s (it is also written to disk), so `pnpm scale load` for 45 s barely changes
  (most of its product requests are first visits; catalogue pages still render per request).
- Disk: ~700 KB per cached product page (HTML + RSC); a shop of 500 products ≈ 350 MB, 10 000 ≈ 7 GB once all
  were visited. A deploy builds a fresh .next, so the cache starts empty after an update.
- Typos: «кром» → «крем», «rhtv» → «крем», «сироватька» → «сироватка», «шампуьн» → «шампунь», «гель для дущу» →
  «гель для душу», «ніацинамидом» → «ніацинамідом» — each ≈100 ms on 10 063 products; «телевізор» stays empty.

## Round 4 (2026-12-17, 03:00 Kyiv): the live demo VPS, 1 core

`scripts/scale/ramp` against https://bioharmony.com.ua (adm.tools «VPS 4G»: 1 core, 4 GB, 53 products, SQLite), run
from a laptop over the internet, so every time includes ~50–80 ms of network. 10 → 20 → 50 shoppers, 60 s each,
every request right after the last (no reading pauses). Raw: data/scale/ramp-2026-12-17.json, ramp-night.log.

| Shoppers | Requests / s | p50 | p95 | p99 | Errors | Server RAM (shop) |
|---|---|---|---|---|---|---|
| 1 (2026-12-16) | 9.9 | 85 ms | 243 ms | 369 ms | 0 | — |
| 10 | 13.9 | 644 ms | 1.4 s | 2.9 s | 0 | 860 MB |
| 20 | 15.6 | 1.1 s | 2.3 s | 3.2 s | 0 | 860 MB |
| 50 | 14.9 | 2.6 s | 5.7 s | 11.8 s | 0 | 830 MB |

- **The ceiling is ~15 requests a second**, reached already at 10 shoppers: past that, more shoppers only queue
  (load average ≈ 1.0 = the one core busy). Nothing failed, memory stayed flat (1.2 of 3.9 GB used on the box).
- Slowest: catalogue / category / brand pages with filters and the search page (rendered per request, ~5 s p50 at 50),
  and the cart price check behind them in the same queue (p95 12.7 s at 50). Product pages (cached) stay the fastest.
- What it means: 15 requests a second ≈ 50 000 an hour. A real visitor makes a request every 10–30 s, so one core
  serves ~150–400 people browsing at the same time — far above a small shop's traffic. An ad burst (a post, a
  mailing) of a few hundred people in the same minute is where pages start to take seconds.
- **2 cores do not double this**: the shop is one Node process and renders on one thread. A second core takes the
  rest (image resizing, Caddy, SQLite, backups, the nightly jobs, the build on update) off that thread — a modest gain
  under load and a faster update. The lever for throughput is caching the catalogue pages like the product page
  (docs/ROADMAP.md), not cores.

## What is left (in docs/ROADMAP.md)

- **The AI tools see at most 300 products** (`lib/ai/catalogue.server`): chat, smart search and the quiz pick. A big
  shop needs a pre-filter, for example by the query's words or the quiz answers.
- **Import speed** (9 products/s) is fine for one move. A nightly supplier sync of 10k rows would want batching.
- **Postgres** (the «є клієнт» switch) has no SQL fast path yet: it uses the Local API path. Write one when a shop moves
  to Postgres, and run the bench on it.
- **Search** uses SQL `like`; an empty match retries with typos corrected (lib/search/fuzzy.server, ≈100 ms at 10k).
  From ~50k products, or for ranking and synonyms, move to Meilisearch or Typesense («є клієнт»).
- **A real-data catalogue** (Open Beauty Facts) instead of the generator. It is not needed for speed.
