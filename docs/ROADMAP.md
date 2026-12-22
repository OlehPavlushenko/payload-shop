<!-- The plan after the prototype: weak spots to fix before selling the shop to clients, features promised to the
     user for later, and how updates reach clients' shops. Started 2026-12-02; tick items off with a date. -->

# Roadmap and weak spots

## Work queue (now) — the working plan lives here, not in the assistant's memory

Order agreed 2026-12-04. Update this list when something is done or the order changes.

Closed items move to docs/roadmap-done.md (/handoff). Keep this queue short: open work and decisions waiting for the user.

**Claude Code process (user 2026-12-15: «бест практики… як правильно налаштувати процес», docs/claude-process.md).**
- [x] CLAUDE.md cut to a 78-line core; the feature log → docs/FEATURES.md; traps by area → .claude/rules/*.md (paths);
  .claude/settings.json (asks before git push / release, denies editing .env, the DB, src/themes/active) + hook
  .claude/hooks/after-edit.mjs (prettier + eslint after every edit); skills /check /deploy /release /handoff
  new-collection; agents get skills / model; closed queue items → docs/roadmap-done.md.
- [ ] Try it for a few tasks: a rule should load by itself when its files are opened; `/doctor` shows the setup.

**Nova Poshta statuses (user 2026-12-15: «де позначати, що відправив, чи воно саме оновить статус?»).**
- [x] Hourly «Отримане» from NP tracking + Telegram alert on refusal / return (lib/checkout/npAutoStatus.server; user: «так»).
- [x] 2026-12-20 A parcel NP still hasn't received a day after the ТТН (code 1) → one Telegram alert + a note line
  (hourly run; tests/int/npAutoStatus). Ukrposhta price estimate waits for a client with an Ukrposhta contract (API token).

**Load test of the live shop (user 2026-12-16: «чи витримає 100 / 1000 відвідувачів? клієнту одразу 2 ядра?»).**
- [x] Night 2026-12-17: 1 core holds ~15 requests / s with 0 errors (≈150–400 people browsing at once), stops at 50
  shoppers by p95 5.7 s; results in docs/scale-test.md «Round 4», advice «1 core is enough, 2 for ad bursts / faster
  updates» in deploy/README.md. Next lever: cache catalogue / category pages like the product page.

**Code style and refactor (user 2026-12-15: «стайл гайд коду для фронта й бека… скіл чи агент… обереш один стиль, рефакторинг»).**
- [x] Next steps, in order (each: tsc, lint, test:int, smoke; visual-qa where visible; own commit):
  1. ✓ 2026-12-16 Local API: explicit overrideAccess / depth in 60 calls (same behaviour, written out; 60b2e66).
  2. Browser fetch: ✓ utilities/api (`api`, `tryApi`, `useJson` with AbortController) + `useDebounced`; 9 admin
     wrappers replaced (0332e86); useJson in Discounts Summary, SearchStatus, VariantTypeSelect, BranchPicker,
     SenderPicker, EditDialog product search, GoogleCategoryField search (smoke types in the search). Left:
     NewOrderForm getJson (reads Payload `errors` itself), ~25 fetch-in-effect places — many
     already guarded (useCodGuard, Lookup counter, useBundles alive); convert when touching the file.
  ✓ 2026-12-16 Vercel skills installed (.claude/skills/vercel-*, code-style §9 says where ours win); async-parallel:
     layout, product, search, bundle, thank-you pages read side by side (202edeb); routes log through lib/log.server
     logError (7eded34). ✓ server-serialization: populate narrows linked categories / products — RSC data of a
     product page 350 → 192 KB, /shop 225 → 181 KB, search 126 → 115 KB (cardPopulate in 11 card queries).
     bundle-barrel-imports: nothing to do (lucide-react / date-fns are optimised by Next itself). Live after deploy
     2026-12-16: product page HTML 560 → 403 KB; the rest is markup (233 KB: icons 74, classes 78, srcset 41) — no
     phone / desktop double render, nothing to cut cheaply. ✓ database skill (fields, Local API, SQL, migrations,
     Postgres readiness) + vendored supabase-postgres-best-practices for Postgres work. Next: rerender-* in
     the big client components of step 3.
  3. Split the big client components with a smoke / visual-qa check each (state → hooks, parts → files):
     ✓ 2026-12-16 BundleBuilder 1307 lines → BundleBuilder 403 + useBundleBuilder, SetSummary, ProductTile,
     PresetList, bundleView (same markup). ✓ 2026-12-16 ProductFilters 900 → 315 + filtersState, useCounts,
     filterEntries, FilterBar; FilterGroups 613 → 285 + FilterOptions, FilterPieces (HTML byte-equal to live,
     visual-qa; the «рядок зверху» bar not shown on this shop, unchecked). ✓ Remarks/Layer 974 → 394 + layerKit,
     useLayer, RemarkCard; ThemeEditor/Editor 770 → 396 + editorParts (Segment), useThemeDraft; PageBuilder 607 → 322
     + builderKit, usePageBuilder; NewOrderForm 751 → 377 + useNewOrder, OrderSums, OrderCreated, newOrderKit (+ smoke
     new-order.admin). Step 3 done (2026-12-16, live e8ffcc3). Tailwind canonical classes everywhere.
     ✓ Filter UX pass (user: «все пригает скакає»), 3 rounds of measuring live vs new: no scroll jump, the column
     still under the cursor (results hold their height while the pointer is in it), chosen filters lead the quick
     row (no extra row), stable quick chips, price chart keeps its place. Open:
     REMARKS_PUBLIC tab overlaps cards at 402
     (demo only, off at launch).
  4. Server: ✓ 2026-12-16 endpoints out of 15 config files into <X>.endpoints.ts (AbTests, Categories, ChatKnowledge,
     ChatThreads, CheckoutDrafts, Remarks, Subscribers, Subscriptions, Suppliers; globals AdTracking, AiSettings,
     GoogleMerchant, SearchEngines, ShopApps, ShopImport; smoke 45/45). ✓ Hooks' bodies of 12 configs → 10 lib files
     (abHooks, remarkHooks, subscriberHooks, userHooks, productHooks, reviewHooks, blog/hooks, mediaHooks, categoryHooks,
     settingsHooks).
     ✓ Agent seo-check (.claude/agents/seo-check.md): what is indexed, meta, JSON-LD, sitemap, AI bots.
  5. Money / checkout files (placeOrder, discounts/engine, subscriptions.server, CheckoutSettings) last, with tests first.
     ✓ 2026-12-20 placeOrder 728 → 316 + orderLines (types, heldBy, tagSets, giftNoteOf), orderLines.server (linesFromDb,
     splitDiscounts), orderCreate.server (cleanForm, number, countUses), orderPay.server (token, prepay, WayForPay);
     tests/int/placeOrder (13) written on the old code first; discounts/orderLines → lineValues. The engine examples
     (`pnpm test:discounts`) had drifted since whole-hryvnia percents (8 of 30 red, kopeck rounding only) → updated,
     now in CI and /check. ✓ discounts/engine 789 → 334 (evaluate, priceCart; the one entry point) + engineTypes,
     engineMath (allocate, whole percents, classes), propose (one product discount), explain (code texts, goals, hints,
     badges); bodies moved unchanged. ✓ subscriptions.server 1056 → 376 (actions, renew, manage endpoint) +
     subscriptionKit (days, signed link, timeline), subscriptionStart (start, orders hook), subscriptionView (box, page
     view), subscriptionRemind (reminders, nightly job); tests/int/subscriptions (13) first. ✓ CheckoutSettings 1139 →
     60 + a file per tab in globals/checkoutSettings (the config dumped before / after: byte-identical, no schema change).
     Step 5 done; left from the list: «Later» below.
  ✓ 2026-12-20 typed lint no-floating-promises in `pnpm lint` (CI, /check; ESLINT_TYPED=1, ~50 s): 22 places, all in
  browser code (none on the server / money path) → `void`, a failed e-mail confirmation no longer cached.
  ✓ 2026-12-22 no code file over 400 lines by lint’s count (max-lines skips blanks and comments; Form/Country/options is
  data), `pnpm lint` 0 errors and 0 warnings. Reviews of the admin splits: code-review — no bugs; admin-ux (7 jobs, desktop
  + phone) — nothing broke; its findings fixed the same day (24de379: React #418 in «Незавершені» on a phone, sums in
  discounts, «Заповніть поле», empty search and counts in «Категорії», a note about new variants left off sale).
  Later, when a file is touched anyway: fetch-in-effect places of step 2.
  ✗ noUncheckedIndexedAccess (decided 2026-12-20): 221 places in src/lib (706 in all), nearly all parallel arrays
  of one length (lines[i] / values[i]) — `!` everywhere would be noise, and TS can't turn it on for one folder. The
  real case it showed is fixed: Nova Poshta «success» with an empty list → a readable error (tests/int/npWaybill).

**Project check 2026-12-15 (user: «попрацювати над візуальною частиною замовлення… скіл стайл гайду… перевірити весь проєкт»).**
- [ ] Left from the checkout review: ✓ 2026-12-20 delivery price on the method pills (Nova Poshta «≈ N ₴» per method,
  «Безкоштовно», «за тарифом») (Ukrposhta estimate → «є клієнт»; default payment stays the card, decided 2026-12-20).
- [x] Visual QA list re-checked and fixed 2026-12-19 (visual-qa twice): grid titles keep 2 lines (prices in a row on
  one line); phones show «N товарів» on its own line; checkout buttons sentence case; dates «3 грудня 2026» (lib/dates
  longDate) and ’; one «Шукати» style; login / contact gaps; one focus ring in the filter search; the chat steps aside
  over «Разом вигідніше», bundle tiles and panel (data-floating-avoid="box"); badge 11 px; no offer tiles on a sold-out
  product; «До / Від N ₴» chips; 40 px sheet ×; the big bento card (framed theme: the photo fills it, no white strip).
  Leftovers closed 2026-12-20 (visual-qa): gallery thumbs ↑ / ↓ buttons, a page of whole thumbs per click, the photos
  fade (mask, no white box); «Для чого» tiles one height (count in the corner, 2-line room only in the sidebar, «і»
  glued); search: chosen filters inline in the desktop bar, one sideways line (the bar stays 48 px, count not cut);
  price chips «1 500 ₴»; `scrollbar-none` was undefined in 12 places (now a utility); NavProgress no longer sets state
  inside Next's useInsertionEffect (console error at every filter pick). The list as it was:
  grid prices on one line (title line-clamp-2 + min-h); red CAPS checkout buttons vs green
  everywhere; /account/login empty strip; /contact form card gap; «Шукати» button colours; section heading sizes; date
  «р.» and straight apostrophes; product content errors (Collagen Active steps / units, Chlorophyll characteristics);
  8 gallery thumbs cut at 1440; «3 фото 1» pill; «Найвигідніше» badge squeezed; volume tiles on a sold-out product.
  Product 402: the chat button covers the price in «Разом вигідніше» while scrolling (visual-qa 2026-12-15).
  Bundle builder (visual-qa 2026-12-16, older than the split): 1440 the chat button touches the panel's CTA; 1280×800
  the panel's button below the first screen; 768 tiles reserve 3 title lines (2 from sm:); 768 sheet × at the screen
  edge, not the content column; 360–402 the chat covers a right tile's button at the bottom.
  Filters (visual-qa 2026-12-16, older than the split): search «Категорія» list jumps when hidden options appear after
  a pick; phones: a chosen quick chip runs off the edge and duplicates «Ви обрали»; 360 «Для чого» tiles cramped;
  chips / «Скинути все» h-8, «Фільтри» h-9 (< 40 px); no «N товарів» on 360–402; double focus ring in the list
  search; chip case «до 500 ₴» vs «Від 4★».
- [ ] Before launch: REMARKS_PUBLIC off (the «Зауваження» tab covers content for every visitor on the demo).

**Admin UX and page builder (user 2026-12-16: «юі експіріенс адмінки печальний… готові рішення… білдер окремо»).**
Audit docs/admin-pass/9-ux-audit.md (top 10, builder, 14 quick wins), research docs/admin-ux-research.md (Payload 3
features we don't use, Puck / Builder.io / Plasmic compared, Shopify / Medusa / WooCommerce practices, Payload 4 risk).
Decision: keep our PageBuilder and grow it (Puck stores its own JSON — 45 blocks, A/B, hidden sections, cache would be
rewritten, 3–5 weeks, high risk; Builder.io / Plasmic are paid clouds). Our own screens keep our classes (Payload 4
drops @payloadcms/ui Sass), Payload screens are tuned through CSS variables and config only.
- [x] A. Quick wins (done 2026-12-16, 3 rounds of visual-qa, smoke 45/45; left: a builder hide→unhide slower than
  0.7 s still costs 2 versions — Payload REST can't delete one; the remarks phone tab's hit area is 32 px). The list of 14: dashboard counts real jobs (unfinished checkouts grey, not
  «справи»; «▲100%» vs 0 → «—»; dates «10 груд.»), readiness checklist folds; lists 50 rows, product search title +
  SKU, «Адреса» instead of SLUG, home first; «Створити» primary; labels («Нова знижка»); price «912 ₴», old price 0
  empty; builder: confirm «Скасувати зміни», no template duplicates in the block chooser, «Сховано в конструкторі» in
  the page form, phone subtitle; remarks button off the content on phones; order form: no «1001» duplicate, review-ask
  text for developers only. Bugs: the builder's preview first shows the wrong theme (regression); «Скасувати зміни»
  writes a new draft; every builder click is a version (home hit maxPerDoc 50).
  - [x] B1 products list (tabs with counts, search title / SKU / variant SKU, price and stock in the row, bulk ±% /
    publish / drafts, manager read-only) and B3 Ctrl+K (orders by number / phone / ТТН / name, products, customers,
    sections, actions) — 2026-12-16, visual-qa + fixes. Also: Payload patch — the list picker's search keeps focus
    (patches/@payloadcms__ui: the drawer list swaps in a transition); share cards /og for pages without a picture;
    /thank-you leftover page deleted on live (service pages noindex: lib/noindexPages).
  - [x] B2 step 1 (2026-12-17): unpublished drafts show their name / price / photo in the list and are found
    (lib/drafts.server copies the draft to the main row; the nightly clean-up no longer deletes a titled draft of a
    product / post / page); «Бренд» / «Категорія» filters in the products list.
  - [x] B2 step 2 (2026-12-17): «Новий товар» dialog (no empty products), publish button «Опублікувати» / «…зміни» /
    «Усе вже на сайті», «Статус» + «Готовність» + «Сховати з сайту» in the sidebar, Бренд / Категорії / Підбірки,
    variants saved by «Опублікувати» (history names the staff member; no silent publish of a pending draft), a
    deleted product's variants go too.
  - [x] B2 step 3 (2026-12-17): «Опублікувати» on an unready product = one message «Щоб опублікувати, додайте: …»,
    the fields outlined, the first in view; «Коротко під назвою» + «Обʼєм» on top of «Основне»; tabs «Блоки
    сторінки» / «Google і соцмережі» / «Знижки й рекомендації»; description placeholder; variants as cards on phone;
    the side preview no longer opens by itself.
  - [x] B2 step 4 (2026-12-17): photo tiles; list search without Enter, old price in the row, ±% example.
  - [x] B2 step 5 (2026-12-17): «Без загальних текстів» in «Блоки сторінки»; the Google tab opens with a plain line
    (what empty fields mean) instead of red «Відсутнє». Description doubling: not reproduced by typing across
    autosaves / other fields (smoke product 69 came from the test's API PATCH while the form was open — two writers).
  - [x] B2 step 6 (2026-12-17): admin-ux re-run (docs/admin-pass/admin-ux-2026-12-17-b.md) fixed: «Видалені (N)» in
    the products list (own page, uk wording), phone «Усі» + old price on cards + 40px touch fields, ±% warns when the
    new price reaches the old one, «Сховати з сайту» everywhere, «Головне» badge on the photo, «Збережено.», toast
    «додайте: фото, ціну, категорію».
  - [x] B2 step 7 (2026-12-17): read-only staff see the variants table as text (GET variant-matrix for staff); with
    variants the top «Ціна» / «Стара ціна» are grey and take no typing; a draft has «Показати на сайті» by «Статус».
  - [x] B2 step 8 (2026-12-17): the products list is by name by default (±% and row edits no longer move rows);
    «Порядок»: Назва А–Я / Нещодавно змінені / Спершу дешевші / Спершу дорожчі (?sort=, lib/products/sorts).
  - [x] B2 step 9 (2026-12-17): price-row hints follow the product: a simple one says nothing about variants; with
    variants the price / old price explain themselves and the top «Артикул» hides (SkuField); HryvniaField
    keeps admin.width (the price row is one line of four again; gift cards' 50% / 25% rows too).
  - [x] B2 step 10 (2026-12-17): the form's «Оцінка» / «Відгуків» grey boxes → one line «★ 4,8 · 4 відгуки» linking to
    the product's reviews (ProductRating, a ui field).
  - [x] B2 step 11 (2026-12-17, admin-ux pass c: docs/admin-pass/admin-ux-2026-12-17-c.md): toasts «Опубліковано — товар
    на сайті.» / «Товар сховано з сайту — …»; «Додайте фото / ціну / категорію»; AI description asks before replacing a
    written one, a readable OUTBOUND_OFF reason; variants «Поставити ціну / залишок» (real buttons), «N у продажу із
    залишком 0», a hint instead of «0 з 0»; «Ціна» without a second ₴; «Збереження…».
  - [x] B2 step 12 (2026-12-17): Google tab — grey length hints in Ukrainian (plugin-seo uk overrides + custom.scss),
    no English article link, «Як це виглядатиме в Google» with the real fallbacks (SeoPreview); the top hint fixed
    (an empty description takes «Для чого (вступ)», not the description).
  - [x] B2 step 13 (2026-12-17): up to 1024 px the whole «Статус / Готовність / Сховати» card is on top of the form.
  - [x] B2 step 14 (2026-12-17, user: «що це за вікно, страшне»): no browser windows in the admin — every
    window.confirm → our askConfirm (orders, ТТН, theme / page builder, categories menu, AI, assistant, A/B); after
    «Зберегти варіанти», «Сховати з сайту» and the AI writers the page reloads without «Уйти со страницы?»
    (ui/useLeaveQuietly); leaving an unsaved variants table asks in our window.
  - [x] B2 step 15 (2026-12-18): «Основне» = Фото → Ціна → Варіанти → Опис; no «Статус · Востаннє змінено · Створено»
    line over a product form; phone tabs wrap as pills (all in sight); a hidden product says «Сховано з сайту».
  - [x] B2 step 16: «Картинка для соцмереж» = tiles of the product's photos (main one by default), «Інша з медіатеки».
  - [x] B2 step 17: a draft has one publish button (top); a product has one «Історія змін» tab (restore link inside).
  - [x] B2 step 18 (admin-ux pass d, docs/admin-pass/admin-ux-2026-12-18-d.md): one toast on publish, upload lines go
    after publishing, the form opens on «Основне», «залишок 0» in «Готовність», AI greyed out with the reason, «−21 %»
    under the old price, «Адреса сторінки · Змінити», ad title wording, solid sticky bar, 3-line Google preview on phones.
  - [x] B2 step 19: «Повернути як було» on a product's history rows (price, old price, stock by the change, SKU, name,
    SEO texts; not for orders' changes or a product with unpublished edits). Rows written before 2026-12-18 have no button.
  - [x] B2 step 20: phone / tablet — «Бренд / Категорії / Підбірки» right after the price (CategoryPicker/slot portal);
    photos 4 in a row, the tapped one gets «← Раніше / Пізніше → / Прибрати» under the grid.
  - [x] B2 step 21: variants — one save model: a live product has no «Зберегти варіанти», a variant edit lights
    «Опублікувати зміни», one toast «Опубліковано — товар і варіанти на сайті.»; a draft keeps «Зберегти варіанти».
  - [x] B2 step 22: a section with its category chosen shows one chip «Розділ › Категорія» (× removes both); reviews
    opened from a product's rating show «Товар: … ×». Admin-ux pass d is closed.
- [x] B. Medium (~2 weeks, closed 2026-12-19): products list on the OrdersList frame (tabs: в наявності / закінчуються / немає /
  чернетки / без фото; price and stock edited in the row; bulk «ціна ±%»); product form two columns (status, price,
  stock, categories on the right); Ctrl+K (orders by number / phone / ТТН, products, settings) on lib/admin/menu;
  one save bar; Payload trash + Media folders + saved list filters (migrations by the schema rule).
  Done: one save bar (2026-12-19), phone pass of orders (one-row tabs, bulk bar at the bottom, order cards order; 2026-12-18), B1, B3, B2 (steps 1–22), menu «Вигляд сайту» (Конструктор сторінок · Тема ·
  Шапка й меню · Підвал · Пошук на сайті; 2026-12-18), order «Хронологія» (who / when for stage, payment, ТТН, note;
  WayForPay, refunds, calls, SMS; 2026-12-18).
  - [x] Media folders (2026-12-18): «Усі медіа / За папкою», folders made by content staff, a photo moved from
    the list's «Папка» column; migration applied to the dev DB by its SQL (backup data/payload-shop.before-folders.db).
  - [x] Saved list filters (2026-12-19): orders filters «Доставка / Оплата / Звідки / Період» (+ CSV) and «Мої
    вигляди» on the orders and products lists (per person, Payload preferences — no table / migration).
  - [x] A deleted order takes its «Хронологія» rows along (lib/orders/orderHistory.server forgetOrderHistory, 2026-12-19);
    a future «стерти дані покупця» job must do the same for kept orders.
  - [x] Files over 400 lines split (2026-12-19): Orders/checkoutFields → orderSidebar, orderDataTab, orderMoneyFields,
    fieldKit; OrderPanel → GoodsCard, BuyerCard; endpoints/manage → manageRead (GET manage, label); lib/changeLog.server
    → lib/catalogHistory.server (what each catalogue collection tracks). No schema change.
- [x] C. Page builder (closed 2026-12-19, C1–C4 live): click a section in the preview → its fields; real fields in the side panel
  (slides / cards arrays, photos from Media, links, products, rich text), the preview refreshes only the changed
  section and loads light (no reels / chat / analytics in the frame), undo / redo, one draft per session (versions
  only on «Опублікувати»), width switch 360 / 768 / 1440, grouped block chooser with «+» between sections, section
  templates and copy between pages, one save model for landings.
  - [x] C1 (2026-12-19): click a section in the preview → its row opens (links in the frame don't navigate); undo /
    redo (↶ ↷, Ctrl+Z); «+» between rows.
  - [x] C2 (2026-12-19): real fields in the side panel — photos from Media, products / categories, slides / cards
    lists, hints, required marks. Left in «Усі поля»: rich text, conditional fields, filtered pickers (brands).
  - [x] C3 (2026-12-19): the frame loads light — no chat, popup, spin wheel, ad tags, visit / A/B counting, chat
    button or remarks tab (utilities/builderFrame); an open slide shows in the preview and holds (no autoplay).
  - [x] 2026-12-20 one edited section re-renders alone in the preview (server action ThemePreview/renderSection +
    BuilderSlot): heading typed → shown 3.3 → 1.3 s; order / hide / add / landings still refresh the whole page.
    Review fixes: a hero slider keeps the open slide after a swap; a quiz + set pair across a feature-off section is
    seen as a pair; undo / redo moved to useUndoHistory; smoke checks the path by its requests.
  - [x] C4 (2026-12-19): the block chooser by groups with a search; «Готові секції» — a copy of a section from another
    page or landing (serves as templates and copying between pages); landings save like pages (a draft in
    Categories.builderDraft, the preview shows it, «Опублікувати»).
- Later: Payload 4 (beta now) migration, dashboard widgets, a Puck pilot only for a separate «Лендінги» collection.

**Admin pass (user 2026-12-13: «фронт уже выглядит солидно; админка сирая и очень сложно читается, особенно маркетинг и тема —
пройти по пунктам, посмотреть функционал, протестировать, докрутить, отключить лишнее»).** One section at a time, together:
I prepare each section first (screenshots at 1680, what every field does, what is unclear / duplicated / unused, test
result, proposal: keep / simplify / merge / switch off), the user goes through it, then I rework it. Order:
- [x] 6. Листи покупцям і менеджерам (user 2026-12-14: «окрема тема — листи пошти налаштувати, поки не зрозуміло там що
  і як»): which letters go out, from which address, SMTP / a mail service on the client's domain (SPF, DKIM), the
  managers' list, how they look; explain it simply first, then set it up.
  Done 2026-12-14: Cloudflare DNS (one SPF = Cloudflare + SendPulse, DKIM sign._domainkey, DMARC p=none), Email Routing
  shop@bioharmony.com.ua → the owner's Gmail, SendPulse SMTP sender shop@ on the authenticated domain, live SMTP_FROM =
  «BioHarmony <shop@bioharmony.com.ua>» (was gmail); a test letter landed in the Gmail inbox. Left: the managers' e-mails
  in «Оформлення й доставка → Менеджерам», look at the «прийнято / відправлено» letters on a real order.
  2026-12-19: the four order letters looked at (`pnpm email:preview`, phone 390 / 700 px): fine; fixed the buyer's phone
  breaking mid-number and the bare «http://…» footer. Decided 2026-12-20 (user: «на своє усмотрение»): managers' e-mails stay empty on the demo
  (Telegram alerts; moved to «є клієнт»); the footer contact e-mail → shop@bioharmony.com.ua and the about-us figure label
  «поріг безкоштовної доставки» (done on live 2026-12-20 with the user's OK). Default payment stays
  the card (a prepayment saves two-way shipping on refusals; COD is one click).
- SMS (user 2026-12-14): the owner is checking the SendPulse package and the sender name «BioHarmony» himself; SMS stay
  on until then (each order writes «не надіслано» to the SMS log).
Rules for the rework: plain Ukrainian labels with one-line hints, the common settings first and the rare ones folded,
no technical words, an example / preview where a setting changes the storefront; the Довідка (docs/ADMIN-GUIDE.md) follows.

**Demo on a host (user 2026-12-10: «пока что запускаем как демо и без индексации»; later a friend gives WayForPay access
and tests real orders in the admin)** — the shop stays a demo: test payments, the «Демо-магазин» notices, orders work for testers.
- [x] Old note re-checked 2026-12-20 (visual-qa): about-us gap, «Фаворити клієнтів» card, /faqs chat over «+» and the
  checkout scroll no longer reproduce; short words / prepositions now stick to the next word in section texts, page
  headers, post excerpts, stats and filter tiles (utilities/tieNumbers). Left: the about-us figure «2 500 ₴» has the label
  «безкоштовна доставка від» (ends in «від») — content, reword in the admin; the folded footer column on phones hides the
  current page's link (breadcrumbs and the title already say where you are: left as is).
- [ ] Left from the item above: ✓ 2026-12-20 the goals message leads with what is won («Подарунок ваш · ще 140 ₴ — і
  доставка 0 ₴», one line in the drawer); on a phone the move dialog → /checkout may paint once at the old scroll.
  Cart carousel: the empty strip is the drawer body stretched to its footer with 1–2 lines, plus one-line titles
  (visual-qa 2026-12-12). 2026-12-13: titles take two lines there (prices on one line); the strip itself stays (moving the
  carousel down only moves the hole). The red order button vs a terracotta accent was the smoke DB theme; live is green.
- [ ] On the server (deploy/README.md): production .env (new PAYLOAD_SECRET, the domain, own Telegram bot, SMTP not gmail;
  WayForPay stays test), the DB + media moved, `pnpm clean:test`, `pnpm migrate`, Caddy HTTPS, nightly off-server backups
  (waits for the user's R2 bucket; restore tested 2026-12-22), launch-check agent on the live domain.
- [ ] Later (the user says): real WayForPay keys from the friend, `pnpm demo:mode off`, remove REMARKS_PUBLIC=1 from
  /srv/shop/.env (the demo shows «Зауваження» to every visitor since 2026-12-11; rebuild after), then «Only when the user says «є клієнт»».
- The server is the user's OWN shop (user 2026-12-10: «єто мой магазин будет, сейчас тестовий, потом настроем полноценно»):
  this VPS runs only BioHarmony — no client shops on it (a client gets their own VPS). The user wants to test the whole
  marketing loop on it before selling to clients — in this order once demo mode is off:
  - [x] Speed first (2026-12-10 – 2026-12-22): Lighthouse phone 90+ (images via the optimizer ✓, inline CSS ✓, warm-up after
    a deploy ✓, click feedback ✓; client code on demand ✓ (product page JS 248 → 116 KB gz); building on GitHub Actions ✓ 2026-12-11 — compile there,
    `generate` on the VPS with the real DB (deploy/fetch-build.sh; read-only token /etc/shop/github-token in place 2026-12-13:
    a whole update now takes ~65 s instead of 10–15 min; on this VPS run update.sh as shop with RESTART=: and restart `shop` as root)).
    PageSpeed 2026-12-13 home: phone 80 (LCP 4.1 s, SI 6.5 s), the hero photo starved by 6 full-size video posters, 5 story
    preloads React adds to every eager <img> and a 640 px logo preload; the hero <picture> had no preload at all. Fixed: card
    posters = lazy resized <img>, hero preloads itself per screen (react-dom preload + media), quality 90 → 75, srcset on
    review photos / story circles, logo at its real size, 24 px slider dots → home images on a slow phone 595 → 181 KB,
    LCP 2.9 → 1.9 s. Left: Next's own polyfill module (~2 KB gz), 40 KB render-blocking CSS (inlining doubled pages).
    Tablets take the desktop hero picture (from 640 px) and the story row is data-floating-avoid — both were done.
    Lighthouse phone 2026-12-20 (live): home 92 (LCP 2.6 s); product 69 cold → 88 warm (LCP 5.9 → 2.2 s: its first photo
    at w=750 — the width a 412 px 1.75× phone takes — wasn't warmed; warm.mjs now also asks 96 / 256 / 750 / 1200);
    /shop 75–79 (LCP 4.2 s simulated). Measured 2026-12-20 (phone, CPU ×4, live): scripts 736 ms on /shop vs 696 ms on a
    search with no results — the 24 cards cost ~50 ms, so a server-rendered card isn't worth it; the first cards' photos
    are preloaded and load in ~70 ms. The rest is the shell shared by every page (React 265 ms, module start 160 ms,
    browser work, many small parts — no single big piece) and the per-request render (~450 ms in the test): the lever
    left is the catalogue cache (postponed: a route swap remounts the filters).
    Lighthouse phone 2026-12-22 (live, 3 runs each, after the catalogue cache): home 88–92, category 85–89, product 85–96,
    /shop 75 / 76 / 88 (server answer ~20 ms; its LCP jumps 2.5–4.9 s). Found and fixed: phones downloaded pictures nobody
    sees — the cards' hover photo, the desktop menu's promo tiles, the footer logo at 828 px: /shop 28 → 15 pictures,
    269 → 112 KB; home 222 → 158 KB. That alone left /shop at 74–91: the kept page still held React's streamed order
    (skeleton, then the catalogue in a hidden block, shown up to 0.3 s after the first paint). lib/settleHtml puts the
    parts in place when a page is kept: locally 7 of 7 runs 93–96, no jumps (before 81–95). Live after the
    deploy: /shop 87–93 (5 of 5, was 74–91), category 92–93, home 85–92; no late photo in any run.
    Taps measured 2026-12-20 (smoke build, phone 412, CPU ×4; INP «good» ≤ 200 ms): checkout typing p50 24 ms, menu
    56–72, filter tile 88–112, card «+» / stepper 120–130 — fine. Opening the cart drawer ~290 ms and the filter sheet
    ~300 ms: our components render in ~20–30 ms, the rest is the browser restyling / laying out the page under a Radix
    modal (its pointer-events lock on body, ~30 ms of it) and painting the panel. Fixed: the scroll lock's body custom
    property made every element restyle (registered non-inherited in globals.css: closing the cart 104 → 72 ms); the
    just-added line scrolled before the first frame (now after it: open right after «У кошик» 392 → 328 ms). Left: a
    lighter own drawer instead of Radix Dialog would take ~100 ms more off opening — not worth the risk now.
    CartModal 467 → 297 lines: one line, the gift line and the hint moved to Cart/CartLine (same markup, smoke 51/51).
    QuickView 535 → 342 + useQuickView (loading, choice, add) + quickViewKit (pure); new smoke quickview.spec (52/52).
    MobileMenuPanel 473 → 294 + Header/MenuParts (row picture, cabinet card, help); menu HTML byte-equal (smoke 52/52).
    CartSets 445 → 207 + Cart/CartSetCard (set card, partial-set hint); bundle smoke checks the card (52/52).
    CatalogView 467 → 386 + lib/catalog/cards.server (the cards' query) + faqText.server; 20 catalogue pages byte-equal.
    CheckoutPage 477 → 367 + checkout/ContactStep (step 1); smoke tests written first on the old code: the POST body and «empty form not sent» (54/54).
    filters/ProductFilters 412 → 251 + filters/QuickChips (the one-tap row and useQuickChips); 18 catalogue / search pages byte-equal (54/54).
    compare/CompareTable 410 → 244 + CompareParts (empty state, switch, column head, pinned row); new smoke compare.spec written on the old code, table DOM byte-equal on desktop + phone (56/56).
    bundles/BundleBuilder 406 → 305 + BuilderParts (phone bar, quick look); builder DOM byte-equal (empty, 2 picked, look; phone + desktop), smoke 56/56.
    products/[slug]/page 544 → 372 + lib/products/page.server (product by slug, «Схожі», «Купують разом»); 9 product pages byte-equal (56/56). The product is read once per request (React cache; was twice: metadata + page).
    search/page 503 → 358 + lib/search/results.server (matches, filters' data, the page of cards); 10 search pages byte-equal (56/56).
    blocks/ShortVideos client 705 → 362 + Viewer (the <dialog>) + kit (shapes, constants); home «Відео» row + viewer DOM byte-equal (56/56).
    InfoVisual 718 → index 76 + ShopVisuals (delivery, payment, chat) + MakerVisuals (partner, factory, quality, sprout) + DataVisuals (range, brands) + kit; 6 info pages byte-equal (56/56).
    Chat/ChatWindow 553 → 369 + useChat (state, polling, start / send / rate); new smoke chat.spec written on the old code, chat DOM byte-equal (form, errors, thread; desktop + phone), 58/58.
    subscription/SubscriptionManage 605 → 324 + SubscriptionParts (next delivery, cancel flow; state stays in the page); subscription smoke extended on the old code (pause → resume → cancel with a reason), moved JSX identical, 58/58.
    quiz/QuizClient 493 → 261 + QuizResult (answer chips, result, e-mail offer); quiz DOM (start, question, result; desktop + phone) identical; page-builder smoke counts home blocks once they stop streaming in (was flaky 11 vs 12), 58/58.
    blocks/Stories/StoriesClient 469 → 174 + Viewer (full-screen story, product chips); stories row + open viewer + next story DOM identical (desktop + phone), 58/58.
    blocks/HeroSlider/Component.client 465 → 330 + Parts (SlidePicture, the «slide» track, controls); hero DOM (first paint, next, dot 1; desktop + phone) identical, moved JSX identical, 58/58.
    SearchPanel/PanelBody 453 → 206 + Parts (groups, highlight, product rows, chips, skeletons, category photos, «all results»); panel DOM (empty, query, typo, sentence, not found; desktop + phone) identical, 58/58.
    lib/chat.server 690 → 420 + chat/managers.server (managers' chats, admin answers, status, Telegram replies, /kb) + chat/kit (TgRef, MAX_TEXT, tgKeys, cleanText); re-exported, importers unchanged; every moved chunk identical to the old code, int 203/203, smoke 58/58.
    lib/discounts/server 612 → 313 + lines.server (cart lines from the DB, subscription percents) + codeCheck.server (liveError, eligible) + toEngine.server; re-exported, importers unchanged. Before the change: scripts/discounts-golden.ts (87 carts: codes, strict buyers, sets, subscriptions, include) and tests/int/discountLive; golden JSON identical old vs new, int 207/207, smoke 58/58.
    lib/discounts/adminEndpoints 449 → 320 + adminStats.server («Результати»: uses, revenue, cost, average order, first orders); discounts-golden now also calls the read-only admin endpoints as an admin (stats 90 / 3650 days, warnings, codes, CSV, preview), identical old vs new, smoke 58/58.
    lib/seo/generate.server 547 → 260 + seo/templates (title / description candidates, the pick, facts for the AI); tests/int/seoGenerate (seeded random, 6 kinds × 5 clicks, snapshot written on the old code) identical, int 213/213, smoke 58/58.
    lib/migration/read.server 552 → 201 + source (shapes, cell helpers) + readYml.server + readTable.server; migration test got whole-catalogue snapshots (WooCommerce, Prom, Horoshop, YML) on the old code, identical; moved code verbatim, int 213/213, smoke 58/58.
    lib/migration/import.server 490 → 340 + existing.server (what the shop has by importKey / SKU / title, category nodes, free slugs, redirects). Before: scripts/migration-golden.ts (a YML + a Prom table planned, imported, imported again on two identical DB copies; products, variants, categories, redirects) — identical old vs new, int 213/213, smoke 58/58.
    lib/feeds.server 488 → 301 + feeds/writers (Google / Meta RSS, YML for Rozetka and Prom, Hotline); all 5 feeds byte-identical old vs new (fresh DB copy each), smoke 58/58.
    lib/suppliers/sync.server 483 → 175 + plan.server (matching, prices, held jumps, missing, new drafts) + kit (types, normalising, retailPrice); supplier test got whole-plan snapshots on the old code (incl. markup «.99», name match, variants, new drafts, no-price rows), identical, int 214/214, smoke 58/58.
    lib/reviewAsk.server 425 → 310 + reviewPage.server (signed link, «Отримане» hook, the order behind a link, the page data); re-exported; scripts/review-ask-check.ts 16/16 on the old and the new code, int 214/214, smoke 58/58.
    collections/Discounts.ts 674 → Discounts/ index 191 + template (templateOf, is, checkFilled, followTemplate) + fields (the «Знижка» tab); generated types and DB schema identical, moved code verbatim, admin DOM identical to the old build (smoke admin, every tab), int 214/214, smoke 58/58.
    collections/Products/index 655 → 391 + mainTab (the «Основне» tab: photos, price row, tidy / priceRow, inventoryBase, variants, description); types and schema identical, moved code verbatim, admin DOM identical to the old build (smoke admin, every tab), int 214/214, smoke 58/58.
    admin/Analytics 579 → 391 + Parts (funnel, channels, insight cards, «Повернення покупців»); moved JSX verbatim, admin DOM identical to the old build (smoke admin, every tab), int 214/214, smoke 58/58.
    admin/VariantsEditor 540 → 386 + Parts (options chips, «Для всіх» row, combinations table); admin DOM identical to the old build (smoke admin, every tab), int 214/214, smoke 58/58.
    admin/Assistant/Board 509 → 225 + Knowledge (the knowledge base and the entry editor) + kit (types, Kyiv time, chat links); admin DOM identical to the old build (smoke admin, every tab), int 214/214, smoke 58/58.
    admin/CategoryTree/TreeClient 494 → 378 + Parts (row thumbnail, count, menu badge, site link, «Бренди» and «Добірки» tabs); admin DOM identical to the old build (smoke admin, every tab), int 214/214, smoke 58/58.
    admin/Recovery/RecoveryActions 411 → 99 + ContactDialog (the «Подзвонити» window: QR, messengers, message, call outcome, earlier calls); admin DOM identical to the old build (smoke admin, every tab), int 214/214, smoke 58/58.
    admin/SupplierSync 409 → 337 + Parts (plan / last-run shapes, formats, price and stock cells); admin DOM identical to the old build (smoke admin, every tab), int 214/214, smoke 58/58.
    payload.config 522 → 420 + jobTasks (the nightly jobs); generated types and DB schema identical, admin DOM identical to the old build (smoke admin, every tab), int 214/214, smoke 58/58.
  - [x] Hero slides recoloured 2026-12-13 (Start Box pink, superfoods orange, sets peach → the warm cream of the site;
    products cut out with @imgly, only the background shifted in Lab): `pnpm media:replace` on the live DB, originals in
    /srv/shop/data/hero-recolor/originals (and locally data/hero-recolor). Better still: ask CHOICE for high-res brand
    photos (choice.ua has only 500 px images and 445 px packshots) → new slides for desktop + phone.
  - [x] Flaky smoke pagebuilder.admin.spec (1 of 3 runs, 2026-12-13; fixed: lib/revalidate third pass 3 s after the save — a
    re-render started before the save stored the old page; 4/4 runs, 27–31 s instead of 42–58): after the SECOND «Опублікувати» the buyer home
    stays at the hidden state for 30 s+ (expected 12 sections, got 11). Buyers would see it after the page's own
    revalidate (≤ 2 min). Check the publish → revalidatePath / after() order against a background regeneration started
    by the reload loop before the publish.
  - [ ] SEO: Google Search Console + Bing (verification in «Пошукові системи й ШІ»), sitemap submitted, watch indexing / CWV.
  - [ ] Google Merchant Center (app «merchant», docs/google-merchant.md) + free listings, then Shopping ads.
  - [ ] Ads tracking (app «ads», docs/ads-tracking.md): GA4 + Google Ads conversion, Meta pixel + CAPI, TikTok pixel +
    Events API (built 2026-12-22, tested on a stand-in: the first live test needs the client's keys and test codes).
  - [ ] Analytics: our «Аналітика» against GA4 / ad cabinets (orders, ROAS by channel from orders.ads / utm).
- [x] SendPulse SMTP «click tracking» is OFF (the user switched it off 2026-12-22 and says letters arrive; the links in a new
  letter were not looked at by us). It used to rewrite links in our transactional letters to
  http://devtest.sendpulse.net/... (password reset, order, review, reorder links blocked by browsers). Our own letters'
  links carry utm and «Аналітика → Повернення покупців» counts what they bring back. Campaign stats (sent / opened /
  clicked per newsletter) in our admin through the SendPulse API — idea (user 2026-12-10), when SENDPULSE keys are on the server.
- [ ] «Сейф» in the admin (user 2026-12-10, idea; after the host): staff passwords for shop services (Nova Poshta cabinet,
  Checkbox, ad cabinets) — encrypted with a server key, by role, «who opened» log, a PIN only as a screen lock. The
  hosting / domain / e-mail / super-admin keys go to a password manager (Bitwarden), NOT here: the vault would live on the
  server it unlocks, and a 4-digit PIN is brute-forced offline in seconds if the DB leaks.

**Catalogue (catalog-qa agent, 2026-12-09)** — content, in the admin: 12 products without a brand, 6 without SKU (+15
variants), 6 only in a top section, 3 published with stock 0, duplicate meta descriptions (/2 & /53, /12 & /21 & /24), no
category meta descriptions; for marketplaces: Rozetka category ids on the 4 sections, characteristics on 17 products,
Prom portal categories.
6. [ ] Then the weak spots and promised features below, by value for a small UA shop.
   - [x] 2026-12-06: «Нове замовлення» in the admin for phone / Instagram / Viber / Telegram buyers: product search,
     a known phone fills the name and the last delivery, the carrier's directory, the server's sums with the shop's
     discounts, «already agreed» → «Підтверджене», the order page link to send (card payment).
   - [x] 2026-12-07: «Змінити товари» on an order after the call (add / remove / quantity; stock by the difference,
     the order's promo code kept, sums and bonus recounted, the buyer told in Telegram) — until paid / ТТН / receipt
     (lib/checkout/editOrder.server, OrderPanel/EditDialog, manage actions editPlan / edit; smoke step).
   - [x] 2026-12-06: «Історія змін» — a product's / category's «Історія» tab: who changed what on the shop, in words
     («Ціна: 398 ₴ → 358 ₴», «Залишок 12 → 11 — Замовлення №1014»), staff vs orders / supplier / imports, draft autosaves
     skipped (collections/ChangeLog, lib/changeLog.server, a year kept); products keep 20 versions instead of 100;
     pages (blocks count / order), posts and discounts (percent, sums, dates; not timesUsed) have the tab too;
     the stock typed in the admin is a change to what was loaded (a sale isn't undone); cart recommendations in one
     place; quiz steps with chips; the newsletter moved into the footer; block chooser previews.
   - [x] 2026-12-05: stock changes in one queue (lib/stock.server: checkout, cancel and refund can't overwrite each
     other) + Telegram «Товар закінчується» at ≤ 5 pcs (switch in Сповіщення; migration low_stock_alert);
     «Оформлення замовлення» as tabs (Доставка й оплата · Знижки й бонуси · Вітрина · Сповіщення · Фіскальні чеки);
     every staff member connects their own Telegram in «Мій профіль»; the product page's delivery line counts the
     cart («Ще N ₴ до безкоштовної доставки»); /feeds/hotline.xml (firmId from HOTLINE_FIRM_ID once registered).
   - [x] Categories and brands in the admin (2026-12-05; the user found the flat table confusing): «Категорії й
     бренди» is a tree page /admin/catalog (components/admin/CategoryTree, lib/categories/tree.server) — tabs Каталог
     (sections → categories, drag or ↑↓ to reorder, product counts, «У меню / Немає в меню»), Бренди (logo tiles),
     Добірки (where each is used); «Упорядкувати меню як у дереві» rebuilds the header dropdowns. The category form
     shows «Розділ» only for a category and offers only sections; «Підбірка» renamed «Добірка (не в меню)».
     The table stays («Таблицею»: CSV import / export).
   - [x] Header menu from the tree (2026-12-05): a section's menu item takes its dropdown from the tree
     (lib/menuFromTree.server; «Підпункти з дерева», empty = on, migration header_menu_from_tree), its own links
     after; a category change drops the menu cache. Header / Footer array rows titled (RowTitle) and collapsed.
6. [ ] Agreed with the user 2026-12-07 (the user: XML feeds not for the release now; Google Merchant through its API
   «как в Shopify»):
   - [x] «Додатки» (2026-12-07): the developer offers apps per client (client.config), the owner switches them in
     «Налаштування → Додатки» (Wix-like; global shop-apps). Feeds default off; the code stays.
   - [x] Google Merchant via the Merchant API (2026-12-07, code done; a live test waits for the user's service account
     key): app «merchant», global google-merchant + components/admin/MerchantPanel, lib/merchant (api.server: JWT
     token, products_v1 productInputs insert / delete, datasources_v1; sync.server: offers from loadFeed, push ~10 s
     after a product / variant change, nightly job merchantSync 05:30, statuses with Google's reasons). Docs say a
     service account only works for its OWN Merchant Center, so one small Google Cloud project per shop (docs/
     google-merchant.md, `pnpm merchant:register` once). One login for many shops = an OAuth app with Google's
     verification — only if ever needed.
   - [x] More apps in «Додатки» (2026-12-07): «Відгуки покупців» (reviews off = the rating reads empty everywhere via
     field hooks on products.ratingAvg / ratingCount, a save keeps the stored value; ProductReviews, the reviews
     wall and bento review tile, POST /next/reviews, the menu link and badge off) and «Незавершені оформлення»
     (draft autosave, «Передзвоніть мені», /next/checkout/draft|callback|resume 404, /admin/recovery says it's off,
     recoveryCount 0). «Вбудовані можливості» on the same page: bonuses, gift cards, «Більше — вигідніше»,
     installments info, SMS — their switch IS their own CheckoutSettings `enabled` (features/catalog SETTING_APPS,
     lib/settingApps.server), so there is one switch, not two. «Збери набір» (2026-12-08): bundleDefs / bundleGift
     return nothing while it is off, so the /bundle pages 404 and neither the cart nor the order counts a set; the
     teaser block, the admin link and the global hide. Features got `paths`: header and footer links to an app that
     is off are left out (lib/features pathOn; /quiz too).
   - [x] **«Реклама й конверсії»** (2026-12-08, the user's idea: sell it as «магазин, який не губить продажі через
     блокувальники й iOS»): app «ads», global ad-tracking — GA4, Google Ads (Enhanced Conversions), Meta pixel, an
     optional server GTM; the purchase also goes from the server (GA4 Measurement Protocol, Meta Conversions API,
     deduplicated by the order number), only with the cookie choice; docs/ads-tracking.md. Live test with a client's
     accounts («є клієнт»). TikTok: 2026-12-22. Later if asked: Google Ads offline upload via the Ads API.
     AI features asked together (semantic search, SEO / descriptions in the admin) were already there: lib/ai/search,
     the SEO generator, AiWriters — show them in the sales pitch.
   - [x] **Developer level** (done 2026-12-08: role developer «Розробник» = content + jobs setup / develop; «Додатки» shows
     him every app with «Запропоновано»; shop-apps `offered` overrides client.config; ads, Merchant, the move are
     `setup` (owner + developer); smoke roles.spec checks he reads no orders / buyers / subscribers / analytics.
     No global refactor was needed: the registry + client.config + owner's choice already split core and apps. Hub
     still later.) (user 2026-12-08: «я супер юзер: включаю клієнту віджети, але не бачу його замовлень»):
     role «Розробник» in every shop (apps, integrations, logs, version — no orders, buyers, money, analytics); the
     offered apps move from client.config.ts (needs a rebuild) to the database, edited by the developer in the client's
     admin; client.config stays as the default for a new shop. Later, with several clients: one hub of the
     developer's, each shop pulls its offered apps by a signed key.
   - [x] **«Тема сайту» as a real theme editor** (user 2026-12-07: «по суті нічого не можна зробити в темі»; done
     2026-12-08): /admin/theme = components/admin/ThemeEditor — presets, accent + 10 colour roles, heading / text /
     accent-word fonts (14 faces with Cyrillic), radius, grain, logo and favicon, contrast warnings, and the storefront
     live in a frame (components/ThemePreview gets the unsaved CSS by postMessage; desktop / phone, 4 pages).
     Then (2026-12-08): button shape (--btn-radius on the 37 storefront buttons + ui/button; chips and inputs keep
     their own), header «логотип по центру» and product cards «у рамці» / «текст по центру» — html data-header /
     data-card (lib/theme themeAttrs), CSS at the end of globals.css, previewed live. Then the product page (photos
     right / two even columns: data-product) and a dark footer (data-footer: local colour variables on .site-footer).

## Next after «Купують разом» (user 2026-12-08: «примитивный конструктор как в Shopify»)

- [x] **QA role + on-page remarks** (done 2026-12-08: role «Тестувальник», collection remarks, storefront layer components/Remarks, /admin/remarks; later: a screenshot with the remark) (user 2026-12-08, first: «даю комусь сайт, він пише й коментує по ходу, що ок, що
  ні»): role «Тестувальник» (no orders / buyers / money); a «Зауваження» button on the storefront for testers and the
  owner — click a spot → text (+ the page, screen size, device, element) → collection «Зауваження» (нове / в роботі /
  виправлено / не баг, replies), a list page in the admin and a Telegram alert. Marker.io / BugHerd-like, built in.

- [x] **Teach the chat AI** (done 2026-12-09: collection chat-knowledge, /admin/assistant, 👍/👎, «У базу знань», Telegram /kb, «Модель для чату»; later: embeddings once a base outgrows word matching) (user 2026-12-08: «відповідає зовсім тупо, як навчити?»; it runs on Haiku 5.5 with
  catalogue lines + delivery facts only). No fine-tuning: a «База знань» collection (question → answer, free texts:
  contraindications, how to take, returns) read first; «Зберегти як відповідь» on a manager's chat reply (admin
  ChatPanel and Telegram) → a Q&A entry; an admin test page (ask → see the answer → «Виправити» saves it); 👍/👎 on AI
  answers in the chat history; the viewed product's usage / actives / supply / reviews in the context; a model setting
  for the chat (Sonnet for quality).
- [x] **AI quiz picks** (user 2026-12-08, a paid app; done 2026-12-09): app «Підбір з ШІ у квізі» (quizAi, off by
  default, the developer offers it); Quiz global group «Підбір за допомогою ШІ» (switch + a hint for the AI). After the
  answers Claude picks from the catalogue (lib/ai/quiz.server: catalogue + filter values, price limit and stock checked
  on the server) with a line about the pick and «чому саме вам» per product; each answer combination asked once (6 h
  cache), 10 fresh ones an hour per visitor; no answer in 12 s = the rule-based pick. ~$0.003 a combination on Haiku.
- [x] **Scale test: 10k+ products** (user 2026-12-08; done 2026-12-09, details and how to re-run: docs/scale-test.md).
  `pnpm scale seed 10000` (a generated YML through the «Переїзд» importer into data/scale/shop.db, 18 min) · `serve` (:3300)
  · `bench`. Fixed: SQLite statistics (lib/db/optimize.server: list queries 390 → 20 ms, admin product list 2.8 s →
  0.13 s), sort indexes + tie-break direction, the filter scope by plain SQL (/shop 2 s → 0.27 s), category counts by
  GROUP BY, «Показати ще» capped at 15 pages, an importer bug (categories under a non-section). Slow SQL log: SQL_SLOW_MS.
- [x] **Scale test, round 2** (2026-12-09 evening, docs/scale-test.md): 30 000 orders (`pnpm scale orders`), many
  shoppers at once (`pnpm scale load`), a buyer's walk in Chrome (scripts/scale/browse.mjs). Fixed: «Аналітика» 5.1 s →
  0.5 s, admin home 1.6 → 0.55 s, every signed-in request −200 ms (orders index customer + date), the product page no
  longer waits 3 s after an order changes (caches marked stale, recounted in the background). 0 errors at 50 shoppers.
- [x] **Cache the product page** (done 2026-12-09): ISR, rendered on the first visit, dropped by every save that shows
  on it (lib/productPages.server: product, variant — a sale's stock too —, review, category, discount, shared texts,
  settings globals), by time (10 min) for other products' cards. A cached product page: 9–15 ms instead of ~140 ms;
  144 cached pages a second at 20 shoppers instead of ~8. Disk: ~700 KB a visited product page (10 000 → up to 7 GB).
  ?variant= reaches the client parts through components/product/ProductParams (useSearchParams would make it dynamic).
- [x] **Catalogue cache** (2026-12-22, lib/pageCache): /shop, /catalog/<slug>, /brands/<slug> without filters answer from
  ready HTML in memory (src/proxy.ts) — the page's own HTML, not another route, so the first filter click remounts
  nothing. Smoke build: 90–133 → 8–13 ms a page, 14 → 276 requests a second; the HTML is the same byte for byte. Dropped by
  every change in the admin, a minute at most otherwise. Pages with filters still render per request.
- [x] **Catalogue / category pages** (history of the item above) stay rendered per request (~150 ms of CPU: their filters are in the address). If a
  big shop needs more: cache the unfiltered page (no query) separately, or a second process with the rate limits and
  the stock queue moved to the database.
  Measured 2026-12-20: live /shop, /catalog, /brands answer in 0.16–0.25 s (cached product page / home 0.08 s);
  SQL is under 1 ms a statement — the time is rendering a ~360 KB page (24 cards, filters, the compact product list).
  A cached copy of the unfiltered page via a proxy rewrite to a separate ISR route would remount the page on the
  first filter click (another route segment: filter state, the tuned «nothing jumps» behaviour). Not now: 0.2 s is
  fine and 1 core holds; when a shop needs it, first try a lighter page (fewer bytes per card / filter list) or
  Next cache components (prerendered shell + the filtered part streamed).
- [x] **Search with typos** (2026-12-09): lib/search/fuzzy.server — an empty match retries with the shop's own words
  (1–2 letters off, the start of a word, the wrong keyboard layout both ways); «Показуємо результати для «…»» in the
  header panel, the /search heading. ~100 ms at 10 000 products.
- [x] **AI on a big catalogue** (2026-12-22): up to 300 products the AI sees the whole shop as before; above that the 150
  closest to the question (lib/ai/catalogueRank: words in the title, sections, purpose, description; quiz filter values;
  «до 1000 грн»), then the best rated of every section and the list of sections. ~0.3 s at 10 000 products (first ~1 s).
  Left if a big client needs it: a question in words the shop never uses («млявість») gets only the best of each section.
- [x] **Subscriptions v1 done (2026-12-09)**: app «subscriptions» — buy box, cart line, checkout consent, signed page
  /subscription/<key>, «Мої підписки», reminders (Telegram / e-mail / SMS), nightly job, «Замовлення → Підписки», the
  subscription panel, order badges; smoke subscription.spec. Left for v2 (below): the token auto-charge, changing the
  address / branch from the buyer's page (now: through the shop), analytics «Підписки» (MRR, churn), dashboard tile.
- [ ] **Subscriptions: research before going further** (backlog, user 2026-12-10: «проаналізувати, як правильно
  налаштовувати, як використовують інші магазини зі схожою тематикою, як інший товар налаштовувати з підпискою, періоди
  налаштовувати окремо?»). Questions: how supplement / cosmetics DTC shops (UA + abroad) set subscriptions up — which
  products, intervals per product or per category, discount size vs the volume discount (today they don't add up, so
  «Раз на 90 днів · 3 уп.» costs the same as the one-off 90-day course — decide: stack, a bigger subscription percent,
  or a subscription-only gift), first-order incentive, skip / pause rules; where the periods are set (shop default,
  category, product) and how a manager sets up a new product in 1 minute. Output: a short report + a proposal before
  any code.
- [ ] **Subscriptions v2 («Підписка», an app)** (user 2026-12-09: «плагін підписок… як автоматом знімати гроші й
  відправляти товар»; design: docs/subscriptions.md). Our own scheduler + WayForPay token CHARGE (variable amount, no
  CVV/3DS), retries +1/+3/+7 then pause; COD = an order to confirm 3 days before. Buy box «Разова / Підписка −10 %»,
  checkout consent, cabinet «Мої підписки» (skip, date, interval, pause, cancel in ≤2 clicks with one retention
  screen), signed links in reminders; admin «Замовлення → Підписки», order badges «Підписка · №N», «Найближчі
  списання», analytics. v1 (user 2026-12-09): every delivery confirmed by the buyer (reminder 3 days before →
  «Підтвердити» = pay by the usual WayForPay page / COD order), no WayForPay changes needed; auto-charge by token =
  a later switch once WayForPay enables tokenization / CHARGE for the merchant.
- [x] **A/B tests («Експерименти»)** (2026-12-10: app abTests, collections/AbTests, lib/ab + ab.server, head script, AbPanel / AbSections, demo `pnpm demo:ab`; v1 = sections of one page or a theme option; settings such as a discount % as B — later) (user 2026-12-08: «тести й гіпотези — що це, як впровадити, як юзати»). An app:
  collection «Експерименти» (hypothesis text, what changes: a block variant / a setting such as the set discount 0 vs
  10 % / a heading text / the theme option; split 50/50; goal: add to cart, checkout, order, revenue per visitor;
  start / stop). The visitor gets a sticky variant (cookie bh-ab, set in src/proxy.ts so the server renders it — no
  flash); lib/analytics events and orders carry the variant; a results page: visitors, conversion and revenue per
  variant, the chance B is better (Bayesian), «зарано» until ~2 weeks and enough orders; «Застосувати переможця».
  Owner rule shown in the admin: one test per page at a time, write the hypothesis first, don't stop on day 2.
- [x] **Page builder in the theme editor** (2026-12-10: ThemeEditor «Сторінки» = ThemeEditor/PageBuilder; pages via drafts + /next/preview, landings save directly; hidden = docs' hiddenSections; quick fields from block configs; header / footer stay in their globals): a «Сторінки» tab on /admin/theme — pick a page (Головна, a category landing,
  an info page), its sections (Pages / Categories layout blocks) as a list: drag to reorder, eye to hide, click to edit
  the section's fields; the storefront frame beside it updates live (Payload Live Preview for pages, or our ThemePreview
  frame + a draft render). Add a section from the block chooser with previews. Header / footer as fixed sections.

## What sells (research 2026-12-08, the user: «иногда кажется реклама только важна, а не сайт»)

Leading DTC beauty / supplement shops (Huel, Grüns, Seed, AG1, The Ordinary, Makeup.com.ua) + Baymard / Spiegel /
Klaviyo / Deloitte UA data. Ads decide how many come; the page, checkout and repeat orders decide what one buyer costs
(CAC = CPC ÷ conversion: 1.5% → 2.5% = −40% per sale; Google prices clicks by landing page quality, Meta by predicted
conversion). For consumables the profit is the 2nd–5th order. To do, by value:
- [x] «Купують разом» redesign (2026-12-08: variant A built — set discount setting, «Без знижки за комплект», «Вистачає на», category «Доповнюють») — 4 variants shown to the user (canvas «Часто купують разом — варіанти блоку»): A bundle
  with «+» photos and −X% total, B routine steps, C compact «+» tiles, D preset set in the buy box. Picks must be
  logical (a kids toothpaste beside a protein kills trust — Baymard): the product's own «Купують разом» first, then
  category logic, co-purchases last. A bundle price needs the discount engine (placeOrder).
- [x] (2026-12-10: CheckoutSettings.reviewAsk + job reviewAskDaily 12:00 — orders.reviewAsk.receivedAt dated on «Отримане»,
  12 days later one message Telegram → SMS → e-mail with /review/<n>.<sig> («Як вам покупка?»: the order's products, stars →
  ReviewForm with the order reference: verified, no e-mail field); approving a review with a photo sends a one-off code
  from the PHOTO discount (−10%, once per order); scripts/review-ask-check.ts, smoke review-ask.spec. Open: «5–10 reviews per
  product first» is content — ask the first buyers by hand) Reviews with photos asked 10–14 days after delivery (Telegram / SMS), a bonus for a photo; 5–10 reviews per product
  first (Spiegel: +270% purchase likelihood at 5 reviews).
- [x] (2026-12-10: CheckoutSettings.reorder + job reorderDaily 11:00 — lib/reorder(.server): due by «Вистачає на» ×
  quantity, Telegram → SMS → e-mail, one-off code from the REPEAT discount, /checkout?reorder=<n>.<sig> refills cart +
  form + code (GET /next/reorder); skips buyers who reordered; scripts/reorder-check.ts. Open: (Viber done 2026-12-10: CheckoutSettings.sms «Спершу Viber» through SendPulse or TurboSMS, SMS fallback); (done 2026-12-10: «Повернення
  покупців» in Аналітика, lib/returnsStats.server — reminders → orders by utm_source=reorder, codes used; review asks → reviews, photos, rewards); products without «Вистачає на» are never reminded) Reorder reminders for consumables: «закінчується курс» in Telegram / Viber / SMS on day ~25 of a 30-day pack,
  one-click repeat, a bonus on the 2nd order (better than subscriptions: ~26% churn at the first renewal in wellness).
- [x] (2026-12-10: «Курс прийому» rows for products with «Вистачає на …» — components/product/QuantityBreaks CourseRow,
  lib/course: «Курс 30 / 60 / 90 днів», packs, ₴ / день, «Найвигідніше» on the lowest per day; subscription plans as the same
  rows; CheckoutSettings.course: pieces instead, the guarantee line under «У кошик». Left out: «що очікувати: 7 / 14 / 30
  день» — health promises on dietary supplements are restricted by UA advertising law, only with the brand's approved texts;
  a first-order gift = the existing «Подарунок» discount with a new-buyer condition, if ever) Buy box like the leaders: a «Курс на 30/60/90 днів» option marked «Найвигідніше», price per day, a gift on the
  first order instead of a deep discount; a guarantee line next to the button; «що очікувати: 7 / 14 / 30 день».
- [x] (2026-12-10: CheckoutSettings.codGuard — prepayment by card for new buyers / all, a limit, no cash after N
  refusals, a call note from a sum; lib/checkout/codGuard(.server), GET /next/checkout/cod, placeOrder enforces, WayForPay
  pays the prepayment only (settle → «При отриманні», payment.prepaid), the waybill's cash part = sum − prepaid, risk notes
  in OrderPanel and the Telegram alert, «Відмови від накладеного» on the dashboard; scripts/cod-guard-check.ts. Open: the
  prepayment's fiscal receipt: «Видати фіскальний чек» refuses on such orders, issue it in the Checkbox cabinet) Cash on delivery guardrails
  (refusals 30–44% in UA; each 150–300 ₴): optional prepayment, a limit, a confirm message for risky orders; track the
  refusal rate.
- [x] Already there: free-delivery line, NP branches / postomats, server ad events, Telegram order updates, quantity
  tiers, bundles, quiz, installments info.

## Big product decisions (backlog) — the user: «пока держим», decide later

- [ ] **Postgres instead of SQLite** — on the same VPS (no extra cost; a 4 GB RAM VPS is enough for shop + Postgres)
  or a managed Postgres ($15–25/month). Needed only for a big catalogue or many orders a minute (see below).
- [ ] **Photos on S3-compatible storage + CDN** — Cloudflare R2 (10 GB free, then $0.015/GB, no traffic fees) or
  Backblaze B2 + Cloudflare. Pays off when media outgrow the VPS disk or several servers share them; also an
  off-server copy of the photos. Both are a per-client choice at «є клієнт», not for the demo.
- [ ] **Video background block («Відео-фон»)** (2026-12-09, user: «в беклог, нет красивой идеи на визуализацию»):
  sources — own file (best: MP4 H.264 faststart + WebM, 720p, 10–20 s loop, 2–4 MB, no audio track unless sound;
  ffmpeg compression on upload; served straight by Caddy with range requests, Cloudflare in front when traffic grows,
  R2 / Bunny later), Vimeo (`background=1`, clean only on a paid plan, `dnt=1`, Player.js for sound), YouTube (IFrame
  API muted autoplay; branding may flash and must not be covered, ~1 MB player, youtube-nocookie + after cookie
  consent). Common: poster first and fade in on «playing», a custom white sound button (off by default, unmute on
  click), «only the poster on phones / Save-Data / reduced motion». Waits for a design idea from the user.
- [x] **AI settings** (2026-12-07): «Налаштування → Штучний інтелект» (globals/AiSettings): on/off, model (Haiku 5.5
  for the demo / Sonnet 5.5 / Opus 5.5 with prices), monthly limit in $, the spend panel (components/admin/AiSpend:
  month / today / last month, by task, by model, latest calls, «Перевірити звʼязок»); every call logged in
  «Журнал ШІ» (ai-usage, 13 months). lib/ai.server askAI() is the one door (key server-only, OUTBOUND_OFF blocks it).
  First use: SEO «Згенерувати» (Claude writes from the page's facts, templates when off / over the limit / failing).
  Next AI uses: the chat assistant (lib/chat/ai.server), product descriptions, review replies.
- [x] **AI search («Огляд від ШІ» in Google, ChatGPT, Perplexity)** (2026-12-07): writers lib/ai/writers.server —
  «✨ Запропонувати питання (ШІ)» on products and categories (6 FAQ rows from the saved data, added to the form),
  «✨ Написати короткий опис (ШІ)» for categories (answer-style intro), «✨ Чернетка статті з ШІ» in posts (answer
  first, H2 sections, links to fitting products found by name and actives, meta; saved as a draft; ≈ $0.003 on
  Haiku). Global «Пошукові системи й ШІ» (globals/SearchEngines): AI bots allowed / blocked (own robots.txt group),
  Google / Bing verification meta, llms.txt intro; IndexNow (lib/indexNow.server: publish → Bing in 15 s, key at
  /indexnow-key.txt, only on a real domain). BlogPosting without an author names the shop. Demo: one draft article
  «Як приймати NMN і з чим його поєднувати». Found by the FAQ writer: Anti-Age Code says «60 капсул» in the text but
  «30» in the specs — the user should check.
  Later: Search Console on the client's domain (AI Overviews show in its numbers), more answer articles.

- [ ] **Fiscal receipt for the cash-on-delivery prepayment** (backlog, user 2026-12-10: wait for the accountant). Today a
  prepay order gets no receipt automatically («Видати фіскальний чек» refuses it). Ask the accountant: NP «Грошовий
  переказ» (what we create now, BackwardDeliveryData Money — the seller issues the receipt for the cash part) or «Контроль
  оплати» (NP issues it); one receipt with the prepayment noted or two (передоплата / післяоплата in Checkbox); when the
  receipt for the rest is issued; income date for ФОП. Then: auto receipt for the prepayment in settle.server and the rest
  per the answer (lib/checkbox.server).

## Only when the user says «є клієнт» (deliberately last)

Do NOT start these before the user names a real client. Then go through them in order:

- [ ] **Ukrposhta delivery price at the checkout** (moved here 2026-12-20): their price API needs the client's Ukrposhta
  contract and business-cabinet token; then «≈ N ₴» on the Ukrposhta pills like Nova Poshta (useDeliveryEstimates).
- [ ] **Managers' e-mails** («Оформлення й доставка → Менеджерам»): decided 2026-12-20 (user: «на своє усмотрение»)
  — empty on the demo, Telegram already alerts the managers; the client adds their own (each gets a confirmation letter).

- [x] 2026-12-22 **Site speed and drops in «Аналітика»**, **demo shop with half a year of history** (`pnpm demo:shop`), header
  buttons pressed before the code is loaded (docs/FEATURES.md, the last lines). Open: whether the made-up history goes to
  the live demo too — the user decides (it would have to be cleaned before the launch).
- [ ] **Launch check of the live shop, 2026-12-22** (launch-check agent; server, access, backups, mail, headers — fine).
  - The user brings: WayForPay login + key; FOP name, РНОКПП, address, IBAN; Checkbox licence key + cashier PIN; Nova Poshta
    key of the FOP and the sending branch; CHOICE certificates; real stock (49 of 63 products have exactly 100); Start Box
    prices; a decision on the 4 drafts; a yes to remove the 83 demo reviews (57 say «Перевірений покупець» with no order,
    they feed Google's aggregateRating) and /reviews-about-us; whether the promises hold (answer in 15 min, sent the same day).
  - Ours, before the keys: full text of the offer and the privacy policy: ✓ 2026-12-22 written as templates
    (docs/legal, scripts/legal-pages.ts), left: the FOP data, a lawyer's look, publish;
    «Кожне нове замовлення» to Telegram on; backup files 644 → 600. (Done 2026-12-22: the setup checklist
    notices test WayForPay / Checkbox keys, a stub offer or privacy policy and demo reviews.)
  - On the launch day, in this order: .env keys → backup → `pnpm clean:test` (it sets stock to 100) → real stock → «демо» words
    (checkout notice, header announcement, /return-policy, home title, COMPANY_NAME) → demo mode and REMARKS_PUBLIC off → one real
    card order with a receipt and a refund → launch-check again.
- [ ] **BioHarmony launch: what the user decided (2026-12-22).** The domain stays bioharmony.com.ua, the Telegram bot and
  the mail (shop@ through SendPulse) stay as they are — nothing to replace. The user finds out about the keys and the
  FOP (WayForPay, Nova Poshta, Checkbox). Merchant and Search Console start after the user's last pass over the products.
- [ ] **BioHarmony launch: no discounts on CHOICE products** (user 2026-12-22: «запускать скидки для чойса нельзя»). Agreed
  and set on the live site the same day (backup /srv/shop/data/before-no-discounts-2026-12-22.db): «Більше — вигідніше»
  off; «Купують разом» 3% (the demo looks livelier); the wheel gives only free delivery (3 sectors of 10); bonuses 1%, up
  to 5% of an order, for registered buyers; codes REPEAT and PHOTO stay, all the other codes and automatic discounts off;
  sprouted grains ×3 = 1399 ← 1407 (3 × the official 469; the ×6 / ×9 / ×12 drafts the same way); no old prices on the
  Start Boxes (not on choice.ua, nothing to compare with). Set builders without a discount (live, no
  percents or free gift). Left for the launch: the Start Box prices (the user knows the official ones), and
  whether 3% / 1% / the 5% and 10% of REPEAT / PHOTO are fine with CHOICE for real sales.
- [ ] **Real keys and data**: for another client: own Telegram bot, SMTP, Checkbox; real WayForPay and Nova
  Poshta keys, the shop's bank details, remove the «Демо-магазин» notice, clean test orders №1001–1014 and other
  test data (test data cleared 2026-12-02: `pnpm clean:test`, run it again before going live).
- [ ] **Postgres option** (`@payloadcms/db-postgres`): SQLite is fine for a small shop (up to ~2–3 thousand
  products, a few orders a minute); bigger shops get Postgres. Same code, another adapter + a data move script.
- [ ] **Media on S3 + CDN** (`@payloadcms/storage-s3`), not on the VPS disk.
- [ ] The client's own domain, VPS (deploy/README.md), Caddy HTTPS, backups off the server + a real restore test.
- [ ] Turn «Скоро відкриття» on while the client fills the catalogue, off at launch.
- [ ] Google Merchant live test (the user 2026-12-07: «проверим, когда перейдём на хостинг»): service account key,
  `pnpm merchant:register`, «Надіслати всі товари» on the real domain (docs/google-merchant.md).
- [ ] LinkedIn post in Ukrainian (the user 2026-12-09: only after hosting, the domain and a full test): why Payload,
  not Shopify / Medusa, and what we built on it. A first draft is in the 2026-12-09 conversation; refresh the facts then.

- [ ] **Several shops: build, update and watch them all** (user 2026-12-21: «если я установил 5 или 10 магазинов — как
  обновлять Payload и наши изменения, как вести их на разработке?»). Decided: one core repo stays (no forks / client
  branches), client code only in clients/<client>/, a thing two clients need moves to the core as an app. Start at the
  SECOND shop (one shop needs none of it):
  1. **CI build per client**: the compile bakes CLIENT and NEXT_PUBLIC_SERVER_URL in, and build.yml knows one (repo
     variables) — other shops fall back to a 15–20 min build on their VPS. A matrix over clients/<client>/deploy.json
     (url, VPS host) → artifact next-<client>-<commit>; deploy/fetch-build.sh asks for its own client's.
  2. **`pnpm fleet:update <tag>`**: goes through the list of servers one by one — update.sh, page codes, journal
     errors, warm — and prints a summary (updated / rolled back / not reached). Waves: the demo first (a day of
     watching), then 1–2 quiet clients, then the rest at night, one at a time; a failed one stops nothing else.
  3. **One list of versions**: shop → version + commit → the last update's result (the fleet summary saved, or each
     shop's «Для розробника» version read over HTTP).
  4. ✓ 2026-12-22 **Smoke on every client theme**: `pnpm test:smoke:clients` (demo-clay green; BioHarmony stays in
     `pnpm test:smoke`).
  5. Later, with many clients: their folders in a separate private repo, so client A never sees client B's code.
  Payload / Next updates stay as in «How updates work» below: a branch, generate:types / importmap, migrate:create,
  checks + screenshots, the fragile list first (admin nav, custom.scss, the beta ecommerce plugin), then a release
  rolled out in the same waves.

## Before the first real client (must)

- [x] **Page builder publish vs the cached home page** (2026-12-10, fixed the same day): it failed 2 of 3 smoke runs — Payload
  runs afterChange before its transaction commits, so a visit in between cached the old page. Every hook now revalidates
  through lib/revalidate (now + again in next/server `after`, once saved); 42/42 + 3 page-builder reruns passed.
- [ ] **Run the launch-check agent** on the client's VPS before buyers come (.claude/agents/launch-check.md). On the
  demo (2026-12-09) it lists what a real launch must replace: WayForPay test merchant, demo bank requisites and the
  «Демо-магазин» checkout notice, demo legal pages (offer without the seller's details), managers not notified of orders,
  83 demo reviews (57 «Перевірений покупець» with no orders), demo users incl. the owner, a weak PAYLOAD_SECRET, localhost
  addresses, «Demo» in the shop name, DEMO10 and wheel test codes, stock 100 placeholders, test Checkbox licence, SMS on
  without a key, SMTP_FROM on gmail, no Turnstile, a Telegram bot shared with another project, STRIPE_* / TWITTER_* in .env.

- [x] **Security review** (2026-12-09: three read-only reviews — public endpoints, access control, injection / SSRF /
  secrets; tests/smoke/security.spec.ts keeps the fixes). Fixed: another product's variant at checkout (price
  tampering), the orders list open to editor / developer / tester, `_verified` settable by buyers and kept on an
  e-mail change, draft preview without staff / with an empty secret, the wheel's prize codes public, no checkout
  limits, import / export files open to buyers, /api/payload-jobs/run open, money settings switched by the developer,
  orders' service fields and accessToken readable over the API, SSRF through redirects / IPv6-mapped / CGNAT
  (lib/safeFetch.server), the user's name unescaped in letters, /discount ?redirect=/\evil, `//` links in chat and
  remarks, no security headers / HSTS, the login cookie without Secure, Host-based fetches in the proxy and
  WayForPay URLs, Ethereal in production, a replayed WayForPay answer after a refund, «оплата при отриманні» on retry
  where the shop doesn't take it.
  Low items (2026-12-10): «Підтверджена покупка» only from the order's review link or a signed-in account (a typed
  matching e-mail is a hint in the alert); /next/spin mails the code to the address instead of showing it on a repeat
  spin; markOrdered closes other drafts by phone (e-mail only for drafts without a phone); /next/delivery rate-limited;
  BEHIND_CLOUDFLARE=1 → CF-Connecting-IP. Accepted: rate limits live in memory (one process; a restart resets them);
  DNS rebinding in safeFetch (staff-only inputs); Payload's csrf list unset (SameSite=Lax protects; the list would
  refuse API clients without Origin).
- [x] **Database migrations instead of the dev push** (2026-12-03: baseline in src/migrations, `pnpm migrate`). Today the dev server syncs the SQLite schema itself
  (`push`). On clients' servers that is unsafe. Switch to `payload migrate:create` / `payload migrate` (files in
  `src/migrations`, committed), run migrations on deploy, push only on the developer's machine.
- [x] **Backups** (2026-12-03: deploy/backup.sh, nightly cron in deploy/README.md; 2026-12-22 a copy per day for 14 days, each checked, and a test restore of a nightly copy on the VPS: database whole, 363 of 363 photos; the off-server copy still waits for the user's R2 bucket): nightly DB dump + media to another place (S3 / Backblaze), restore tested.
- [x] **Deploy kit** (2026-12-03: deploy/ — README, systemd, pm2, Caddyfile, backup.sh, update.sh; .env.example): Docker image or a one-command VPS script (Node, pm2/systemd, Caddy with HTTPS), `.env`
  template, health check.
- [x] **Smoke tests** (Playwright): home → category → filter → product → cart → checkout (cash on delivery) →
  thank-you → order in the admin → waybill. Run before every update. (2026-12-04: `pnpm test:smoke`, 14 tests,
  ~2.5 min: own production build on :3100 over a copy of the DB, OUTBOUND_OFF=1; the waybill is only checked to
  render, never created. Not on servers — needs Chrome.)

## Weak spots vs Horoshop / Prom / WooCommerce

- [x] (2026-12-05: Google, Meta, Rozetka, Prom, Hotline at /feeds/*.xml; categories mapping 2026-12-07) **Marketplace feeds**: Rozetka (XML), Prom (YML/XML), Google Merchant (RSS), Facebook/Instagram catalog,
  Hotline/Price.ua. One `/feeds/<name>.xml` route per format from products + categories mapping in the admin.
- [x] (2026-12-05: Suppliers, nightly sync by SKU; 2026-12-07: new products as drafts — name, SKU, price by the rule, stock, description, up to 5 photos, category / brand by name, 50 a run, lib/suppliers/create.server) **Imports from suppliers**: XML/CSV/YML feed by schedule → prices and stock (and new products as drafts).
- [ ] **Dropshipping** (backlog, user 2026-12-07: «заложить, делать когда будет реальный поставщик для теста»):
  (a) the shop sells a supplier's goods — orders marked for the supplier, the waybill with
  the supplier as sender; (b) the shop is the supplier — partner accounts, drop prices, a feed for droppers,
  their orders and payouts. Groundwork already there: Suppliers (prices, stock, new products from their lists),
  stock in one queue (lib/stock.server), Nova Poshta waybills. Plan when a supplier appears: product → supplier link
  (from the sync, by SKU), an order line «від постачальника» → the supplier gets the order (e-mail / Telegram /
  their API), the waybill from the supplier's Nova Poshta key as sender, the supplier's stock separate from ours.
  Estimate: (a) 4–6 days, (b) 8–12 days, plus a test with the real supplier.
- [x] **Big catalogues** (2026-12-07): from 600 products in a category / search (lib/catalog/scope.server
  SERVER_FACETS_FROM, FACETS_SERVER_FROM in .env) the filter counts are made on the server — the page sends the
  counts for its selection, the filters ask GET /next/catalog/facets for the others (the sheet's «Показати N»), the
  last counts stay on screen meanwhile. 20 000 products: 70 ms, a 3 KB answer instead of a ~2 MB list. Smaller
  catalogues keep the instant in-browser counts. Smoke: catalog.spec has a phone sheet test; run the suite with
  FACETS_SERVER_FROM=1 to test the server path on the demo.
- [ ] Past ~30 thousand products or for ranked / synonym search: a search engine (Meilisearch / Typesense; typos
  are handled in-house since 2026-12-09) — when a
  client has such a catalogue.
- [ ] **Warehouses and stock** (backlog with dropshipping, same trigger — a real client with two places / a supplier;
  estimate 5–8 days; decide together with dropshipping — what is sold from our own stock,
  what from a supplier's): several warehouses / pickup points with their own stock, stock per variant, reserve on
  order (now stock is taken off when the order is placed and returned on cancel), incoming goods and write-offs
  with history, low-stock alerts to Telegram (the home page already lists «Закінчуються»), stock sync from the
  supplier's feed for dropship goods, and later accounting exports (1C / BAS, Dilovod, KeyCRM).
- [ ] **«Оплата частинами» for real**: today a badge + calculator (CheckoutSettings.installments). Real: monobank
  «Покупка частинами» and PrivatBank «Оплата частинами» APIs as payment types at checkout (contracts by the client).
  Backlog (user 2026-12-07): labour-heavy — each bank: contract, test keys, its own payment flow, callbacks, refunds;
  about 4–6 days per bank. Start when a client asks and has the contract.
- [x] **SMS** for buyers without Telegram (2026-12-07, user: «предварительно настроить, это важно»): TurboSMS or
  SendPulse, events placed / shipped / cancelled, texts, «only without Telegram», test SMS, «Журнал SMS». Demo
  settings on; real sending needs the client's paid package, alpha name and key (with «є клієнт»).
- [ ] **Markets: languages + countries** (user 2026-12-14: «мультиязычность и мультимаркет как в Shopify, на Германию
  выходить — свои оплаты и доставки; заложить уже сейчас?»). Decision 2026-12-14: not built now, only kept possible.
  - Why not now: Payload localization turns every text field into per-language rows (a migration of the whole
    catalogue, doubled admin forms) for clients that sell in Ukraine only; a German market also needs VAT per country,
    Impressum / AGB / Widerruf pages, GDPR consent, EUR prices, Stripe / PayPal / Klarna, DHL / DPD / Hermes — each a
    project of its own, worth it only with a client that sells there.
  - Already in place: currencies through plugin-ecommerce (supportedCurrencies), carriers and payment types as lists
    (lib/checkout/options CARRIERS / PAYMENTS) with one module per service, country list (lib/countries), client
    config per shop (clients/<client>), the admin i18n (uk; en is built in).
  - Keep it possible: no new hard-coded «₴» / «UAH» in code (use lib/currency), new carriers / payments as entries in
    the options lists with their own server module, storefront texts in components rather than scattered literals.
  - When a client sells abroad: 1) Payload `localization` (uk + de/en) on products, categories, pages, posts, globals;
    2) a «Ринки» global: country → language, currency, carriers, payment types, tax; 3) /de/… routes (Next i18n
    routing) and hreflang in the sitemap; 4) price per currency (plugin priceIn<CUR>); 5) legal pages per market.
- [x] (2026-12-04, queue item 3) **Roles**: manager (orders only), content editor, owner — today every admin can do everything.
- [ ] **ecommerce plugin is beta**: watch its releases; our order fields and checkout are our own, the plugin
  mainly gives products/variants/carts.

- [~] Not reproduced 2026-12-06 (empty / full cart, menu navigation; the agent ran while a broken build was being served). Bug (visual-qa 2026-12-06): hydration mismatch on /shop — a ProductCard badge «Новинка» in the HTML, «−10%» only
  on the client: «Новинка» counts days up to ShopSettings renderedAt, which can differ from when the cached product
  list was rendered (a product at the «Новинка» days boundary). Make the card's «now» come with the list itself.

## Promised features (the user's ideas)
- [x] SEO «Згенерувати» for title and description (2026-12-06): products, categories, brands, posts, pages; a new
  variant per click from the item's own data (lib/seo/generate.server; an AI writer can replace it later).
- [x] (2026-12-06: meta.shoppingTitle, empty → lib/feeds.server shoppingTitle; Google and Meta feeds) «Назва для Google Shopping» on products (brand + what + key property + volume, up to 150) with the same
  generator; the Merchant feed uses it, the description stays factual (no promo words).
- [x] (2026-12-06: app/llms.txt/route.ts, smoke-tested) AI search: /llms.txt (shop, sections, delivery and payment in plain text); robots.txt already lets AI bots in
  (rule «*»); keep Product / FAQ JSON-LD and direct FAQ answers.
- [ ] Shop migration service «з Shopify до нас» — see the section «Shop migration service» below (2026-12-06).

- [x] Pre-launch password page «Скоро відкриття» (2026-12-04): Налаштування → Доступ до магазину, countdown,
  «Повідомити про відкриття» → Підписники, preview password / admin pass, noindex while closed. Off by default.

- [x] Clean-up and refactor (2026-12-04): template seed endpoint and Stripe removed, ~20 dead files, shared request
  guards (lib/http.server, lib/html, isAdminUser), one cart-lines parser (lib/checkout/lines), checkout / order panel /
  wheel / filters split into parts; −3 470 lines. Left: 59 lint errors (mostly react-hooks set-state-in-effect),
  header comments in 18 src/blocks files, the template e2e test (English UI + Stripe) → replaced with our smoke tests (2026-12-04).

- [x] Refunds («Повернення коштів», 2026-12-03): whole order or lines, WayForPay REFUND, Checkbox return receipt,
  certificate / bonus parts back, stock, statuses «Частково повернене» / «Повернене», buyer letter + Telegram (docs/REFUNDS.md).

- [x] Discounts engine (docs/DISCOUNTS.md, 2026-12-03): automatic discounts and codes on products / categories / brands,
  2+1, every N-th, gifts, free shipping, the best set for the buyer, per-line split on the order (refunds, Checkbox,
  WayForPay); cart and checkout priced by the same engine, badges; admin templates, one-off codes + CSV, «Перевірити
  на кошику», per-discount results. Left: «магазин платить до N ₴» for shipping, «товари-умова» for gifts.
- [x] Filters: horizontal layout (2026-12-07): «Де фільтри на компʼютері» in «Фільтри каталогу» — column or «рядок над
  товарами» (components/filters FilterBar: a pill per group with a dropdown, switches as pills, a stable list that greys
  instead of hiding, «Скинути все» beside the count; full-width grid 4–5 a row). Phones unchanged.
- [x] Filters: colour swatches and size/volume chips from product variants (done earlier: source «Варіант товару»).
- [x] Blog: reading progress bar on articles (2026-12-02).
- [x] Mobile checkout (2026-12-06): the order on top as a collapsible bar (photos, N товарів · sum; opened = editable
  lines), «Підсумок» with codes, totals and the pay button at the end after the steps; checkout header = logo ·
  «Безпечне оформлення» · phone (no exit link: «Продовжити покупки» sits under the lines); compact one-line footer.
- [x] (2026-12-05: product page counts the cart) Cart: progress «до безкоштовної доставки» exists in the drawer — check it on checkout and the product page.
- [x] (2026-12-05: CheckoutSettings tabs, category form with «Розділ») Admin: shop logo on login and in the header (in progress 2026-12-02), CheckoutSettings split into tabs
  (Доставка · Оплата · Сповіщення · Чеки), a tidier category form.
- [x] Account pages, login / register redesigned (2026-12-03).
- [x] E-mail confirmation on sign-up; guest orders on a confirmed address join the cabinet (2026-12-03).
- [x] «Надіслати лист ще раз» for an unconfirmed account (/next/auth/resend, 2026-12-03).
- [x] «Converting circular structure to JSON» on the product form fixed by a plugin-seo patch (2026-12-03).

## Shop migration service («переїзд до нас», user 2026-12-06)

**Backlog (user 2026-12-07):** a real client's shop is needed to test it, so nothing is built before that. Later it
can be an app in «Додатки» («Переїзд»: paste the old shop's address / keys → dry run → report → import).
Done 2026-12-08 for Prom / Horoshop / Rozetka / WooCommerce / any table (the user: «та делай, пускай будет»): app
«migration», global shop-import (components/admin/ShopImportPanel: file or feed address → report → «Перенести» in the
background with progress), lib/migration (read.server: formats → one catalogue; import.server: plan + run, upsert by
importKey / SKU / title, sections + categories + brands, photos, variants via saveVariantMatrix, specs, 301
redirects; the proxy now redirects old «.html» / «.php» addresses). Tests: tests/int/migration.int.spec.ts, smoke
tests/smoke/apps.admin.spec.ts; checked on our own Prom YML into a DB copy (61 products, 230 photos, re-run = 61
updated, no copies). Still open below: Shopify (metafields / metaobjects), customers and orders, blog / pages, the
check list after a real move.

**What to answer a client (estimate, development time, our side):**

| Source | What moves | Time |
|---|---|---|
| Shopify, typical (≤ 500 products, no metaobjects) | products, variants, photos, categories, SEO, blog, pages, old URLs → 301 | 1–2 days |
| Shopify with metafields / metaobjects, custom sections | + mapping of own fields and sections to our blocks | 3–5 days |
| WooCommerce (REST API) | products, variations, attributes, categories, photos, posts, URLs | 2–3 days |
| Prom / Horoshop / Rozetka (YML / XLSX export) | products, prices, stock, photos, categories (no blog / pages there) | 1–2 days |
| OpenCart (DB dump or export module) | products, options, categories, photos | 2–3 days |
| Customers and orders (any, with consent) | buyers by phone / e-mail, order history | +1–2 days |

Plus design of the info pages from scratch when the old ones are theme sections (+1–2 days), and the check list
after the move (counts, 20 random products side by side, redirects of the 50 most visited pages) — included above.
Generic first (items below), the first real migration takes about +50%.

Goal: a shop on Shopify (later WooCommerce, Prom, Horoshop, OpenCart) moves to us in about a day. The typical
catalogue moves in one run; only the shop's own metaobjects need a short mapping by hand. Sold as a service with
the shop.

What exists (BioHarmony, one store): scripts/export-shopify.mjs (Admin GraphQL → JSON: products, options, variants
with prices / stock / SKU, images, HTML descriptions, SEO, collections with product order, blog, pages, menus,
discount codes, two of its own metafields and one metaobject type) and scripts/import-shopify.ts (Local API:
re-runnable, images downloaded once, HTML → Lexical, Shopify links rewritten, Shopify paths → ours in redirects.ts).
It is tied to BioHarmony's metafield names and clears the catalogue first.

Steps:
1. [ ] **Generic export.** Every metafield of products, variants, collections (namespace.key, type, value) and every
   metaobject definition with its entries; customers and orders only behind a separate flag. Paged, resumable,
   progress printed. Token: a read-only custom app in the client's admin (read_products, read_content,
   read_online_store_navigation; read_customers / read_orders only with the owner's written consent).
2. [ ] **Mapping file** per shop (data/migrations/<shop>.json, made by a «dry run»): which metafields go to our fields
   (volume, composition, usage, FAQ, subtitle…), which become «Характеристики» rows, which are dropped; which
   collections are sections / categories / brands / collections (guessed from the main menu and the vendor field,
   as scripts/lib/category-tree.ts does now); price currency and rounding. The dry run prints a report: counts,
   unmapped metafields with examples, products without photos or prices, duplicate slugs.
3. [ ] **Import into a fresh shop without clearing.** Upsert by the Shopify id kept on each record (products,
   variants, categories, posts, pages), so a second run only updates; images by hash; HTML → Lexical as now.
4. [ ] **Metaobjects** (the manual part): each definition → a Payload collection or a block, chosen in the mapping
   (e.g. ingredients → a collection linked from products; landing sections → our blocks). One small adapter per
   definition; the common shapes (list of text + image, FAQ, testimonials) as ready adapters.
5. [ ] **URLs and SEO.** Every old Shopify address (/products/…, /collections/…, /blogs/…/…, /pages/…, and the
   client's own redirects from Shopify) → our address in «Переадресації», so Google keeps the positions; sitemap
   resubmitted; meta titles / descriptions carried over (empty → «Згенерувати»).
6. [ ] **Customers and orders** (optional, with consent): customers → buyers (no passwords: «встановіть пароль»
   e-mail on the first login), past orders → read-only history in the cabinet and in the analytics.
7. [ ] **Check list after the move**: counts match, 20 random products compared side by side (price, variants,
   photos, text), redirects for the 50 most visited old pages tested, feeds valid, smoke tests green.
8. [ ] Other sources with the same mapping step: WooCommerce (REST API), Prom / Horoshop / Rozetka (YML / XLSX
   export — lib/suppliers/parse.server already reads YML, CSV and XLSX), OpenCart (CSV).

Not moved: Shopify apps and their data (reviews apps → our Reviews only through their CSV export), themes (our
design and blocks instead), payment history and payouts, gift cards' balances unless exported by the owner.

## Modules and themes (after the demo features, before the second client)

- Proposal 2026-12-06 (the user asked to split the look from the features for ~5 clients): docs/ARCHITECTURE.md —
  core · features (registry + client.config) · themes (tokens, section variants, @theme overrides) · clients/.
- [x] Step 1 (2026-12-06): feature registry src/features/catalog.ts + clients/bioharmony/client.config.ts; quiz, chat,
  feeds, popups switch off without a schema change (plugins/features, lib/features featureOn / featureGate / blockOn);
  «Налаштування → Для розробника → Модулі магазину» lists them.
- [x] Step 2 (2026-12-06): theme tokens — presets in src/themes/presets (bioharmony = globals.css, clay «Теракота»),
  fonts in src/themes/fonts, global «Тема сайту» (preset cards, own accent colour, radius) → lib/theme themeCss in the
  root layouts; drawings and dark panels use --brand / --brand-ink / --ink / --cream; order buttons --cta.
- [x] Steps 3–5 (2026-12-06): hooks useProductCard / useCartDrawer / useBuyBox (checkout and filters were split
  already); slots src/themes/slots.json linked per client by scripts/theme-link.mjs into src/themes/active (predev,
  prebuild, postinstall, smoke); second demo client clients/demo-clay (Теракота, own card + announcement bar, quiz /
  chat / popups off); `pnpm client:preview <client>` builds it on :3200 with its own DB copy; CLIENT in .env.
- [x] «Збери свій набір» redesign (2026-12-06, after looking at ~14 shops' builders): tier ladder always visible,
  category tabs, quick look, «+ У набір» / «✓ У наборі» with reasons when blocked, slots box, discount in hryvnias
  (set discounts are whole hryvnias now, engine + lib/bundles), compact phone bar + sheet, edit banner, «Зібрати ще
  один», picks kept in sessionStorage. Ideas not done yet: a bonus at the top tier, a set type to start from.
- [x] «Зробити подарунком» for sets (2026-12-06): Bundles global «Подарунок» (on, free card, up to 3 packaging
  products); the builder's gift row + GiftDialog; packaging = an ordinary product line (price, stock, receipts,
  refunds as usual), the card text in claim.gift → order contact.giftNote (OrderPanel, manager e-mail, Telegram
  mark, the buyer's order page). Demo: «Подарункова коробка» 79 ₴ and «Крафтовий пакет» 35 ₴ (collection
  «Подарункове пакування»). Smoke: tests/smoke/bundle.spec.ts. Later: print the card text on the packing list.
  In the cart the packaging is the set card's last row (× drops it, the set stays a gift).
- [x] Several builders + hub (2026-12-06, the user: shops push cosmetics, home and slimming sets): /bundle lists every
  builder (cards: photos, tiers, «до −20%», products count, gift), builder pages have crumbs → /bundle and chips
  between builders («Коротка назва»), sitemap, header «Набори та програми» → «Збери свій набір». Demo builders:
  Детокс, Краса (beauty), Еко-дім (eco-home, 6 slots), Схуднення (slim, from 2 products) — scripts/lib/demo-bundles.
- [x] Repeats and variants in sets (2026-12-06): per builder «Один товар — до N шт.» (repeat; 1 = different products
  only, the discount for variety; 2–5 = the tiers count all units) and «Товари з варіантами» (the buyer picks a
  variant in the tile; different variants = different items). Claim { products, variants? } paired (lib/bundles
  claimItems / lineFits, shared by the cart and the engine); tiles: toggle, or a − N + stepper + variant select;
  the cart's set card merges the same line into «2 шт.». Demo: Схуднення = repeat 2 + variants (the shaker).
- [x] Ready sets and a full-set gift (2026-12-06): per builder «Готові набори» (up to 3, «Почати з готового» cards
  above the products, one tap fills the set) and «Подарунок за повний набір» (a product at 1 ₴ with each set at
  the last tier: engine gift line, stock and receipt as any gift; badge on the last tier, a line under the ladder,
  «+ подарунок» in the hint). A set below its first tier keeps its gift mark in the cart and its «Подарунок» note in
  the order. Demo: presets for all four builders, gifts for Детокс / Краса / Еко-дім.
- [x] Printing for bundles (2026-12-06): OrderPanel «Пакувальний лист» (A4: goods as checkboxes, gifts, comment, the
  gift note) and «Надрукувати листівку (A6)» from contact.giftNote (components/admin/OrderPanel/print). A builder's
  own photo for the /bundle card already existed (builder «image»); the hub's last tier shows «+ 🎁» for a full-set gift.
- [ ] Next for modules: more features in the registry (reviews, bonuses, gift cards, recovery, analytics), more
  slots when a client needs them (header, product gallery, checkout summary), section variants in the admin.
- [ ] **Features as Payload plugins** in a pnpm workspace (`packages/*`), each one a folder with its collections,
  endpoints, admin views and storefront components, switched on in `payload.config.ts` per client:
  reviews, spin wheel + popup, recovery («Незавершені»), analytics, admin dashboard, Nova Poshta, WayForPay,
  Checkbox receipts, buyer Telegram, quantity breaks, filters, shared content. A plugin brings its own migration.
- [ ] **Theme layer**: the storefront reads design tokens (colours, fonts, radius, shadows, spacing) from a
  «Тема» global instead of fixed values in globals.css; **presets** to start from — BioHarmony (paper + green),
  Мінімал (white + black), Бʼюті (nude + rose), Техніка (dark + blue) — each still editable.
- [x] **Layout variants** (2026-12-08, the theme editor «Макет»: header, product card, product page, footer — see the
  theme editor item above; more variants = one attribute value + CSS) per section, chosen in the admin: header (logo left / centred / with search), product
  card (classic / overlay / compact), product page (gallery left / sticky / full-width), filters (column / row
  on top), footer. Blocks of the home page already are this kind of building set.
- [x] One «core» repository (2026-12-08): clients are folders (clients/<client>/, config + own theme components), not
  forks or branches, so a core update reaches every client. Releases: `pnpm release patch|minor|major`
  (scripts/release.mjs: checks + smoke, version, CHANGELOG.md, commit + tag, no push). Safe update on a VPS:
  deploy/update.sh builds into .next-build beside the running .next, migrates, swaps, restarts, checks the shop
  answers, else deploy/rollback.sh (previous build + code; the DB stays, restore from the backup only if needed).
  A failed build or migration never touches the running shop. Version + commit in «Налаштування → Для розробника».
  Each VPS reads the private repo with its own read-only deploy key (deploy/README.md). Later, if clients grow:
  a client's private files in a separate repo, an «оновлення доступне» note in the admin.

## How updates work (several clients, each on their own VPS)

- The shop is **our product in one git repository**. Payload, Next and plugins are **npm dependencies** pinned to
  exact versions in `package.json`; we never edit `node_modules`. Everything custom is our code (collections,
  hooks, admin components, storefront), built on Payload's public extension points — so a Payload update doesn't
  overwrite it.
- **What can break on a Payload/Next update**: things we use that are close to Payload internals — the admin menu
  (`NavWrapper`, `NavHamburger` from `@payloadcms/next/client`), CSS overrides of admin class names
  (`custom.scss`), the beta ecommerce plugin's fields and hooks. These are few and listed here; check them first.
- **Our update cycle**: bump versions on a branch → `pnpm install` → `payload generate:types` +
  `generate:importmap` → `payload migrate:create` if the schema changed → typecheck → smoke tests → screenshots of
  the main pages → merge → tag a release (e.g. `v1.4.0`) with notes.
- **Rolling out to a client**: on their VPS `git pull` the tag (or pull the Docker image) → backup → `pnpm install
  --frozen-lockfile` → `payload migrate` → build → restart. One script, so it is the same for every client.
- **Client differences live in data, not code**: logo, colours, menus, texts, filters, delivery/payment settings,
  keys — globals, collections and `.env`. A client that needs custom code gets it as a plugin/folder or a branch,
  so the common code still updates cleanly.
- **Versions**: patch updates monthly (security), Payload minor versions after a week of others using them,
  majors (Payload 4, Next 17) planned as a project.
