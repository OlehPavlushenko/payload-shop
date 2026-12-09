# Scale test: 10 000+ products

How the shop behaves with a big catalogue, and how to check it again after changes. It runs on its own copy of the
database (`data/scale/shop.db`), never on the dev one.

## Run it

```bash
pnpm scale seed 10000   # copy payload-shop.db → data/scale/shop.db, generate a YML of 10 000 products and import it
                        # with the «Переїзд» code (~18 min), add photos and filter values, create the test staff
pnpm scale serve        # production build into .next/scale, started on http://localhost:3300 (≈2 min to build)
pnpm scale bench        # time the storefront, the API and the admin → table + data/scale/bench.json
```

- `pnpm scale bench` with a word after it runs only the lines whose label contains that word.
- The admin on :3300 uses the smoke-test admin (tests/smoke/env.ts).
- The scale server logs every SQL statement slower than 40 ms («[slow sql] …»). In any server, `SQL_SLOW_MS=<ms>` turns
  on the same log.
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

## What is left (in docs/ROADMAP.md)

- **The AI tools see at most 300 products** (`lib/ai/catalogue.server`): chat, smart search and the quiz pick. A big
  shop needs a pre-filter, for example by the query's words or the quiz answers.
- **Import speed** (9 products/s) is fine for one move. A nightly supplier sync of 10k rows would want batching.
- **Postgres** (the «є клієнт» switch) has no SQL fast path yet: it uses the Local API path. Write one when a shop moves
  to Postgres, and run the bench on it.
- **Search** uses SQL `like`. That is fine at 10k (≈60 ms). From ~50k products, or for typo-tolerant search, move to
  Meilisearch or Typesense («є клієнт»).
- **A real-data catalogue** (Open Beauty Facts) instead of the generator. It is not needed for speed.
