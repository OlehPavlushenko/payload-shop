<!-- Feature map of payload-shop (moved from CLAUDE.md on 2026-12-15): what exists, where its code lives, how to check it. Read on demand: grep it for a feature before changing it. -->
# payload-shop — features and where they live

## Why this project

- The user (Ukrainian developer, works with Shopify daily) wants to offer Ukrainian small businesses a cheap,
  good-looking shop with a ready admin (products, collections, blog, pages) that can be extended and integrated.
- Shopify was ruled out for selling to UA clients:
  - its Terms forbid processing orders outside Shopify Checkout (our BioHarmony custom checkout does that);
  - Nova Poshta branch choice inside Shopify Checkout needs Plus;
  - Shopify is ~0.03% of UA e-commerce (AfterShip). Prom, WooCommerce, OpenCart and Horoshop dominate.
  - BioHarmony on Shopify stays a portfolio demo only.
- Chosen: **Payload CMS + Next.js**:
  - one admin for shop + blog + pages, fully extendable (custom fields, views, buttons, hooks, endpoints);
  - MIT, free; own checkout is legal;
  - each client later runs it on **their own VPS** (the user pays nothing for hosting);
  - it is also React/Next portfolio for the user's AI/React job goal.
- Medusa was compared: stronger commerce, but no CMS/blog and heavier hosting (server + worker + Postgres + Redis).

## What exists

- `create-payload-app -t ecommerce` with Payload 3.94.2 (now 3.95.0), Next.js 16 (Turbopack), pnpm, **SQLite** (`file:./payload-shop.db`, ignored).
- Template parts:
  - `@payloadcms/plugin-ecommerce` (beta): products, variants (variantTypes/variantOptions/variants), carts, orders, transactions, addresses (Stripe adapter removed 2026-12-04: payments are WayForPay, cash on delivery, bank transfer);
  - plugin-seo, plugin-form-builder;
  - Categories, Pages (blocks), Media, Users;
  - (the template seed endpoint was removed 2026-12-04; demo data: `pnpm seed:demo`, the empty-DB home placeholder is src/lib/homeStatic.ts);
  - the storefront in `src/app/(app)`.
- Git: private GitHub repo https://github.com/OlehPavlushenko/payload-shop (origin, branch main-new, pushed 2026-12-07 at
  the user's request). Push only when the user asks; the DB and media are not in git (back them up separately).
- `pnpm dev` runs it on http://localhost:3000 (`/admin` for the admin). The user may run it themselves.

## Features (the former «Progress» log)

- Plan after the prototype, weak spots and how updates reach clients: docs/ROADMAP.md (keep it ticked).
- The working plan is the «Work queue (now)» at the top of docs/ROADMAP.md — keep plans and decisions there (the
  user asked: in files, not in the assistant's memory). Real keys, client domain/VPS, Postgres/S3 wait in «Only when
  the user says «є клієнт»» — don't start them before that.

- Step 1 done: UAH (`src/lib/currency.ts`), admin + storefront in Ukrainian, countries with UA first (`src/lib/countries.ts`).
- Step 2 done (catalog): `pnpm shopify:export` → `data/shopify-export.json` (git-ignored), `pnpm shopify:import` (re-runnable,
  clears the catalog, reuses downloaded images). BioHarmony: 63 products, 16 variants, 25 categories.
  - Shopify doesn't track stock there → imported as 100 (`UNTRACKED_STOCK`).
  - Blog: Posts collection + `/blog`; 4 articles imported. Pages with text imported (4); the other Shopify pages
    are built from theme sections (empty body) → to design here (about, delivery & payment, contacts, FAQ).
  - Not imported yet: compare-at prices and SKU (Payload has no fields for them).
  - The import refreshes the running storefront via `POST /next/revalidate` (secret: PAYLOAD_SECRET).
- Screenshots: `pnpm shots [--dark] [--full] /shop /products/<slug>`.
- Step 3 (design) done for home, shop, product, cart drawer: BioHarmony tokens/fonts in `globals.css` + layout;
  header/footer from the Header/Footer globals; home = Pages `home` built from blocks in `src/blocks/*`; all filled by
  `pnpm theme:import` (Loyalty theme files + export; menus fallback `scripts/data/<store>-menus.json`).
  Order after a fresh DB: `pnpm shopify:export` → `pnpm import:all` (= shopify:import, then theme:import:
  the home page refers to categories by id, so re-run both after a catalog import).
- Categories have kind (section/category/brand/collection), parent and sortOrder (filled from the main menu by
  theme:import, scripts/lib/category-tree.ts); breadcrumbs, chips and brands come from src/lib/categoryTree.ts.
- Step 4 (checkout) done: /checkout + /checkout/thank-you, POST /next/checkout (lib/checkout/placeOrder.server: prices,
  stock, promo code on the server), /next/delivery (carrier directories; NOVA_POSHTA_API_KEY in .env), WayForPay
  (/next/wayforpay return + /service; test merchant unless WAYFORPAY_* set), order fields in collections/Orders/checkoutFields,
  global «Оформлення замовлення». Test a card answer locally by POSTing a signed answer to /next/wayforpay.
  A live shop (NODE_ENV production) without WAYFORPAY_SECRET_KEY offers no card and asks no card prepayment
  (wayforpay.server cardReady / offeredPayments; the public test secret would let anyone sign «Approved»), unless
  WAYFORPAY_TEST=1 (the demo server: test merchant on purpose; remove before a real launch).
  SMTP_FROM: a plain address or «Name <address>» (payload.config fromParts).
- Admin for the manager: home = components/admin/Dashboard (what needs attention, numbers by period, latest
  orders, hits); order = components/admin/OrderPanel (stages Нове → Підтверджене → Відправлене → Отримане, paid,
  cancel with stock back, Nova Poshta ТТН: price, create, label PDF, tracking, delete) via /api/orders/:id/manage
  (lib/checkout/stageRules = THE order state rules, shared by the panel, manage / bulk endpoints and tests/int/stageRules:
  no ТТН / «Відправлене» / «Отримане» before a card / bank / prepay order's money; «Отримане» after «Відправлене»; cancel
  refused once paid / received / on its way; «Оплачено» → «Передоплату отримано» for a pending prepay; receipts only for
  money in; cashDue = what the post office collects. Orders' status / paymentStatus / amount have access.update false —
  change them only in server code that checks these rules. settle.server alerts «поверніть» for money it can't count;
  staleOrders.server cancels unpaid card / prepay orders after 3 days in the nightly prune)
  (collections/Orders/endpoints.ts, lib/checkout/novaposhta.server.ts). Sender branch: global «Оформлення замовлення».
  After adding admin components run `pnpm payload generate:importmap`.
- Admin pass 2 (2026-12-14): Header / Footer are unnamed tabs (no schema change); the logo / favicon are edited only in
  /admin/theme (header.logo / favicon hidden there, still read from Header); popular search terms = search-panel.terms
  «Пошук на сайті» (header.searchTerms hidden, no longer read); ui pointers via components/admin/AdminLink.
- Admin menu (admin.components.Nav = components/admin/ShopNav, Shopify-like, chosen by the user as «variant A»):
  Головна · Замовлення (Усі, Незавершені) · Товари (Категорії й бренди, Відгуки) · Клієнти (Покупці, Підписники, Повідомлення) ·
  Маркетинг · Контент (Сторінки, Блог, Спільні блоки, Медіа) · Вигляд сайту (2026-12-18: Конструктор сторінок =
  /admin/theme?tab=pages, Тема = /admin/theme, Шапка й меню, Підвал, Пошук на сайті; a link with a query is current
  only while the address has it, ThemeEditor writes ?tab into the address) · Аналітика, Налаштування at the bottom (/admin/settings = components/admin/Settings, also the
  technical tables under «Для розробника»). Home = views.dashboard (components/admin/Dashboard, no collection cards).
  «Повернення» was renamed «Незавершені» (/admin/recovery). The menu is ONE list, lib/admin/menu (sections, settings
  cards, «Для розробника» tables): ShopNav, components/admin/Settings and plugins/adminLayout (Payload groups, order,
  global names) read it — a new collection / global / view = one line there. Payload folds the menu at ≤1440 px wide — shoot the admin at 1680.
  Phones / tablets (2026-12-18, one breakpoint 900 px): the .orders-list tabs are one sideways row, 40 px high
  (orders, products, recovery; ui/ChosenTab scrolls to the chosen one); .orders-list__cards rows are cards (a ticked
  one shaded whole, tr.is-picked); the orders' bulk bar shows only while rows are ticked, fixed at the bottom, 2×2
  (.orders-list__bulk--float); an order's cards go buyer → payment → note → goods → delivery → «Хронологія» under
  1100 px (the timeline sits under the delivery in the left column); Payload's «Востаннє змінено» strip is hidden on
  orders (html.order-form).
  Orders list = components/admin/OrdersList (tabs, search, ТТН status, bulk confirm/ТТН/paid/labels via
  /api/orders/bulk and /api/orders/labels/pdf); /admin/customers = components/admin/Customers (buyers by phone).
- Products list as a work table (2026-12-16, B1): views.list = components/admin/ProductsList (tabs Усі / В наявності /
  Закінчуються ≤ LOW_STOCK / Немає / Чернетки / Без фото with counts, search title / SKU / variant SKU, 50 a page,
  -updatedAt). Queries lib/products/adminList.server (variant stock sums and «без фото» ids via SQL with a Local API
  fallback, then plain Payload `where` + payload.count; stock tabs = published only). Row edit QuickInput → POST
  /api/products/:id/quick; bulk (price ±% whole UAH, publish, to drafts) → POST /api/products/bulk
  (collections/Products/endpoints, job content) → lib/products/quickEdit.server (normal payload.update: hooks drop the
  page; products with a draft over the published version are skipped). Rules lib/products/quickPrice. Check:
  tests/int/quickPrice, tests/smoke/products-list.admin.spec.
  Filters «Бренд» / «Категорія» (2026-12-17, B2): ProductFilters (client, ?brand= / ?cat=, kept by tabs and search)
  over productFilters (categories by kind, in optgroups per section; a section counts its categories); productListQuery adds
  `categories in [id]` to every tab and count. «Порядок» (?sort=, lib/products/sorts: by name by default, so a price
  change in the row or by ±% never moves rows; recently changed / cheaper / dearer), kept by tabs, search and pages.
  Deleted products (2026-12-17, B2 step 6): «Видалені (N)» link in the list header → /admin/collections/products/trash,
  where ProductsList renders ProductsList/Trash (viewType 'trash'; payload.find trash: true, newest first, links to
  the restore page); uk wording in payload.config translations. Phone: «Усі» select-all in the bulk bar, old price
  editable on cards; ±% dialog warns when a new price reaches the old one.
- Product form, B2 (2026-12-17): «+ Додати товар» = components/admin/ProductsList/NewProduct (dialog «Назва →
  Створити», POST /api/products?draft=true; ?new=1 opens it; src/proxy.ts sends /admin/collections/products/create
  there). Sidebar: components/admin/ProductStatus (UI field: state, autosave line, «Сховати з сайту» via the bulk
  route, «Готовність» links to fields; ≤ 1024 px a short state line on top of the form) and CategoryPicker (Бренд /
  Категорії / Підбірки over `categories` by kind; ./categories loader; a section with a chosen category of it has no
  chip of its own, × on the category drops it too). Publish button ProductPublish (label by
  state; saves an unsaved variants table first — VariantsEditor/bridge; the table marks the form changed and asks
  before leaving; a live product has no «Зберегти варіанти» — the top button is the one save, a draft keeps it). variantsEndpoint passes req («Історія» names the staff member) and, with a draft pending, writes
  the variant fields to the draft and the live row (whole row: a partial db.updateOne empties arrays). Deleting a
  product deletes its variants first (dropOwnVariants beforeDelete; an ordered one stays as a draft); «Історія»
  shows rows from the document's own life (SQLite reuses ids). Check: smoke products-list.admin.spec.
  - Publish check (2026-12-17): ProductStatus/readiness (useReadiness — the same checks as the sidebar and
    readyToPublish; goTo, markMissing) → ProductPublish stops an unready publish with one toast, red outlines and
    the first field in view (an unsaved variants table with a priced row counts as the price). components/admin/
    ProductFacts (UI field: landing.subtitle / landing.volume on top of «Основне»). VariantsEditor rows are cards
    ≤ 640 px (td data-label). ProductStatus resets the saved view to the plain form on leaving (no live preview
    carried to the next product) and keeps the active document tab in view on a scrolling tab row (custom.scss:
    closer tabs ≤ 900 px, a scroll-driven fade). Read-only staff: no AI writer buttons (AiWriters), no photo drop
    zone (GalleryBulkUpload), no address lock (html.product-readonly), grey «Без бренду / Без категорії / Не в
    підбірках» selects (CategoryPicker). Check: smoke products-list.admin.spec (toast, red marks, no publish request).
  - Photo tiles (2026-12-17): GalleryBulkUpload/GalleryTiles over the same `gallery` array — grid, «Головне», drag /
    ← → (moveFieldRow), × (removeFieldRow), a click opens that Payload row (SET_ROW_COLLAPSED + a <style> hiding the
    others, rows with errors stay), «з медіатеки» = an empty row opened. List: SearchBox (the list follows typing),
    old price in the row (QuickInput compareAt → /quick; lib/products/quickPrice oldPriceError), ±% example on the
    first ticked product (BulkDialog). Check: smoke products-list.admin.spec, int quickPrice.
- Unpublished drafts in the main row (2026-12-17): lib/drafts.server mirrorUnpublishedDraft (afterChange of products,
  posts, pages) copies the latest draft version to the main row while the document is not published (Payload writes
  draft saves to versions only, so the list showed «без фото · ₴», search missed it, and the nightly «порожні
  чернетки» rule could delete a titled draft — it now also checks the latest version: latestDraftTitles). Check:
  smoke «an unpublished draft is listed by its name, found and filtered by brand».
- Quick search Ctrl+K / ⌘K (2026-12-16, B3): provider components/admin/CommandPalette (+ «Пошук… Ctrl K» button in
  ShopNav, `shop:palette` event; Ctrl+K inside Lexical stays its link key) → GET /next/admin-search (staff; no q = the
  role's links from lib/admin/menu + «create» actions; ?q = 5 orders by number / phone any form / name / e-mail / ТТН
  via SQL, 5 products by title / SKU, 5 buyers via lib/customers.server — orders and buyers need job orders).
  Rules lib/admin/search (parseQuery, searchLinks), server lib/admin/search.server. Check: tests/int/adminSearch,
  tests/smoke/command-palette.admin.spec.
- «Нове замовлення» (2026-12-06): /admin/orders/new = components/admin/NewOrder (phone / messenger orders; «+ Нове
  замовлення» on the orders list). Endpoints collections/Orders/endpoints/manual (products search, buyer by phone,
  preview = priceCartOnServer, create = placeOrder with the 4th `staff` param — channel from MANUAL_CHANNELS
  (lib/attribution), confirmed, manager in source.utmMedium; never from the body, the public checkout can't set it).
  Cyrillic LIKE in SQLite is case-sensitive: search with the typed / lower / Capitalised / UPPER forms.
  «Змінити товари» (2026-12-07): OrderPanel/EditDialog → manage actions editPlan / edit → lib/checkout/editOrder.server
  (shares orderLines.server linesFromDb / splitDiscounts and orderLines heldBy with placeOrder; stock by the difference inside oneAtATime with
  takeStock / putBackStock — never returnStock there, it queues itself). Blocked once paid / ТТН / receipt / refund.
- Recovery: the checkout autosaves to CheckoutDrafts once a phone/email is valid (useCheckoutDraft →
  /next/checkout/draft), «Передзвоніть мені» → /next/checkout/callback, resume link /checkout?resume=<key>.<token>;
  /admin/recovery = components/admin/Recovery (drafts + declined/unpaid card orders, call card, «Повернуто
  магазином» from orders.recovery.recovered). Telegram alerts: lib/notify.server, needs TELEGRAM_BOT_TOKEN; managers
  connect in «Оформлення й доставка». New admin views (admin.components.views) need a dev server restart.
- Interest analytics: lib/analytics (browser: visit/view/wishlist/cart/checkout once per session, sendBeacon) →
  /next/track (bots and headless browsers skipped — tests need a normal userAgent) → ProductStats daily rows
  (lib/analytics.server, atomic SQL upsert); /admin/analytics = components/admin/Analytics (funnel, insights, table).
- Emails (lib/emails.server): «прийнято» to the buyer (card: when paid), «відправлено» with the ТТН, «скасовано»
  (orderCancelledHook; not for an unpaid card order), a copy to the
  managers (notify.emails). SMTP_HOST/PORT/USER/PASS/FROM in .env; without them a test Ethereal inbox and a copy
  in data/emails/*.html. `pnpm email:preview [order]` (scripts/email-preview.ts) renders «прийнято / відправлено /
  скасовано» and the managers' copy for an order to data/emails/preview-*.html without sending (test addresses in
  memory when the order or the shop has none). Footer: name · phone · e-mail · the site as links, each unbroken.
  TELEGRAM_BOT_TOKEN is set (@bioharmony_alerts_bot, shared with the BioHarmony API: both
  read getUpdates when a manager connects).
- SEO fixes (2026-12-16, agent seo-check): lib/seo staticPageMeta (canonical + OG url) on /bundle, /bundle/<slug>,
  /gift-card, /quiz (the last two in the sitemap when on); noindex meta on login / create-account / forgot-password /
  logout; (app)/[slug]/[...rest] → the shop's 404 for deep unknown paths; home sr-only h1 = its SEO title; «Пошукові
  системи й ШІ» aiBots allow / search (search bots yes, training bots no) / block. Check: curl the page, robots.txt.
- Share cards (2026-12-16): a page without its own picture shares /og?t=<title>&h=<HMAC> (src/app/og/route.tsx, next/og,
  src/fonts/Inter-Bold.ttf): logo, title, host in the theme's colours (lib/theme themeColors); the home card shows the
  footer «about». lib/seo defaultOgImage(title) → lib/ogCard. Order: own SEO image → product photo / category image /
  post cover → the card. Check: curl the page's og:image, open it (bad signature → 404).
- Service content pages out of search (lib/noindexPages: thank-you): noindex,follow in (app)/[slug], skipped by the
  sitemap and scripts/seo-regenerate. Check: curl -s /thank-you | grep robots.
- SEO pack: /sitemap.xml (src/app/(app)/sitemap.ts), /robots.txt (src/app/robots.ts — must be at the app root),
  Shopify paths → ours in redirects.ts; admin «Переадресації» (plugin-redirects) applied by src/proxy.ts (Next 16
  middleware; matcher/config changes need a restart). Import/export CSV: plugin-import-export (last in plugins,
  sync, «⋮» menu on products, categories, subscribers, discounts); orders: «Експорт в Excel» (/api/orders/export.csv).
- Newsletters: SendPulse (lib/sendpulse.server; SENDPULSE_CLIENT_ID/SECRET in .env, empty until the user gives them).
  Subscribers (source: footer/popup/wheel/checkout, name, phone) go to one address book on create; Promo global tab
  «Розсилка (SendPulse)» shows the state and «Надіслати всіх». Checkout has «Хочу отримувати знижки й новини».
- Category URLs: /catalog/<slug>, brands /brands/<slug> (lib/categoryPath; components/catalog/CatalogView renders
  /shop, both routes; wrong prefix → 308); old /shop?category=… → 308 in src/proxy.ts. scripts/migrate-category-links.ts
  rewrote saved links once (re-runnable).
- «Більше — вигідніше»: lib/quantityBreaks (tiers per product volume.mode default/own/off, shop default in
  CheckoutSettings.volumeDefault — demo on: 2 pcs −5%, 3 pcs −10%); tiles components/product/QuantityBreaks; drawer and
  checkout via useCartLines().volume; placeOrder applies it before the promo code (orders.totals.volumeDiscount).
- «Курс прийому» (2026-12-10): products with «Вистачає на …» (lib/course packDaysOf) show the quantity choice as rows
  (QuantityBreaks Course / CourseRow: «Курс 30 днів», packs, ₴ / день, «Найвигідніше» = lowest per day); PurchaseOptions draws
  the subscription plans as the same rows, both states in one reserved height. CheckoutSettings.course {pieces, guarantee,
  guaranteeLink} → ShopSettings useCourse (the guarantee line under «У кошик»).
- Category product order: Categories.productOrder (sortable in the admin; filled from the export by
  scripts/lib/collection-order.ts at the end of shopify:import); CatalogView uses it for «Найвідповідніші».
- «Швидкий перегляд» (the card's eye on desktop, «Обрати варіант» for products with variants): components/ProductCard
  QuickView (the window), useQuickView (loads the product and variants in stock, starts on the card's colour, choice,
  quantity, «У кошик»), quickViewKit (pure). Check: smoke quickview.spec (eye → «Більше» → «У кошик» → drawer at 2).
- Side panels (cart, filters, phone menu; components/ui/sheet + globals.css «Side panels»): slide in once the page is calm (slideWhenCalm),
  only transform moves. Check: open the cart on a slowed CPU (DevTools ×5) — an even slide, no jump. Cards in short form (SearchPanel/query
  trimCard: «Підібрали для вас», search, articles, promo) keep the colour swatches: tests/int/cardSwatches.
- Gift certificate in the header menu (2026-12-26): a menu item with the address /gift-card gets a gift icon and the
  sale colour (Header/DesktopNav, MobileMenuPanel, MenuParts Round accent); with 8 items the row is tighter below
  1280 px, under 900 px the item is the icon alone. Lemika: clients/lemika/fill/runGiftMenu.ts adds it to a filled shop.
  Check: /shop at 768 / 1024 / 1440 px and the phone menu.
- Comparison /compare (up to 4 products, «Лише відмінності», a compact row pinned under the header on desktops):
  components/compare (store in localStorage, CompareButton / CompareCardToggle / CompareBar), app/(app)/compare
  (page, CompareTable, CompareParts). Check: smoke compare.spec (desktop + phone: pick 2 → «Порівняти (2)» → table,
  only differences, «×»).
- Reviews: collection Reviews (pending → approved, reply, verified by an order with the email), POST /next/reviews
  (lib/reviews.server, 5/hour per IP, Telegram alert); products.ratingAvg/ratingCount recounted by hooks;
  components/reviews (Stars, ProductReviews #reviews, ReviewForm); stars on ProductCard and under the product title.
  Admin list: components/admin/ReviewList (tabs; ?where[product][equals] → chip «Товар: … ×», tabs keep the product).
- Cash on delivery guardrails (2026-12-10): CheckoutSettings.codGuard (prepay ₴ for new / all, maxAmount, refusals, riskFrom;
  empty = off) → lib/checkout/codGuard codVerdict (shared) + codGuard.server (history by phone: completed / cancelled
  «refused»). placeOrder enforces (staff / renewals pass, risk notes still written to payment.risk); a cash order with
  payment.prepay waits «pending» (orderPay.server awaitsPrepay / cardDue) → cardPayment pays the prepay only → settle sets
  «cod» + payment.prepaid; novaposhta codUAH = amount − prepaid. Checkout: useCodGuard → GET /next/checkout/cod.
  Check: scripts/cod-guard-check.ts on a DB copy. Smoke prepare turns the rules off.
- «Курс закінчується» (2026-12-10): CheckoutSettings.reorder (enabled, leadDays, discountCode, channels) → job reorderDaily
  (lib/reorder.server; timing lib/reorder reorderDue from products' supply / subscription.packDays): one message per
  order (Telegram tellBuyer → SMS event «reorder» → e-mail), orders.reorder {sentAt, via, code}; via «reordered» /
  «expired» = skipped. Link /checkout?reorder=<n>.<sig> → GET /next/reorder → useCheckoutDraft refills cart, form, code.
  Check: scripts/reorder-check.ts on a DB copy; smoke prepare makes a received order for tests/smoke/reorder.spec.
- «Відгук після отримання» (2026-12-10): CheckoutSettings.reviewAsk (enabled, afterDays, photoDiscountCode, channels) → job
  reviewAskDaily 12:00 (lib/reviewAsk.server; orders.reviewAsk.receivedAt set by reviewReceivedHook on «Отримане», else
  updatedAt; 45 days max). Link /review/<n>.<sig> → page app/(app)/review/[ref] (components/reviews/OrderReview → ReviewForm
  with orderRef): POST /next/reviews `order` = verified + reviews.orderNumber. Approving one with a photo → rewardPhotoReview
  (one-off code, lib/discounts/oneOffCode.server — shared with reorder). Check: scripts/review-ask-check.ts on a DB copy.
  Order sidebar shows it in words: components/admin/ReviewAskField (the group's admin Field).
- Fiscal receipts: lib/checkbox.server (Checkbox API: cashier signin, shift, /receipts/sell; discounts spread per line so
  lines = payment). Auto on card paid (settle.server, CheckoutSettings.fiscal.cardAuto), «Видати фіскальний чек» in
  OrderPanel (manage action receipt). Test cash register connected (CHECKBOX_LICENSE_KEY + CHECKBOX_PIN, signinPinCode); a test receipt for №1014 worked.
  order_id must be a UUID, so the order number goes into the receipt header.
- Buyer updates without email: thank-you page cards (components/checkout/OrderUpdates) — «Статус у Telegram»
  (t.me/<bot>?start=o<number>_<hmac>, lib/buyerTelegram.server; /next/checkout/telegram?check=1 reads getUpdates and
  keeps the chat in orders.contact.telegramChat) and «Фіскальний чек» (waits for receiptUrl). orderTelegramHook
  (orders afterChange) sends paid / confirmed / ТТН / received / cancelled / receipt. getUpdates offsets are confirmed
  only for updates older than 10 min (notify.forgetOldUpdates), so manager and buyer «Start» don't eat each other.
  SMS to buyers (2026-12-07): lib/sms.server (TurboSMS — TURBOSMS_TOKEN, or SendPulse — the newsletter keys; phones →
  380XXXXXXXXX; every attempt → collection sms-log, a year) «Спершу Viber» (2026-12-10, sms.viber / viberSender / viberOnly): the SAME
  service sends a promotional Viber message with a button (sendSms button / viberText) and the SMS as its fallback —
  TurboSMS hybrid (viber + sms), SendPulse POST /viber + additional.resend_sms (sender id from GET /viber/senders);
  tests/int/viber.int.spec.ts. + lib/smsOrders.server (placed beside the «прийнято»
  e-mail, shipped / cancelled from orderSmsHook; «Лише тим, хто не підключив Telegram»). Settings CheckoutSettings.sms
  (no schema defaults; empty texts = SMS_DEFAULTS), panel components/admin/SmsPanel (GET/POST …/checkout-settings/sms).
- Product form: tabs Основне (description, photos with GalleryRowLabel, price, old price, SKU, VariantsEditor) · Опис для
  сторінки · Питання · SEO · Додатково; the plugin's enableVariants/variantTypes/variants are hidden — variants are
  edited as options + a table via /api/products/:id/variant-matrix (collections/Products/variantsEndpoint.ts).
- Site chat: «Написати в чат» in the floating contact button → components/Chat/ChatWindow (name + phone/e-mail first,
  thread kept in localStorage, polls /next/chat). lib/chat.server posts buyer messages to the managers' Telegram;
  managers answer by REPLYING to the bot's message (read in the shared getUpdates pass: buyerTelegram.linkBuyers →
  chat/managers.server linkChatReplies, re-exported by chat.server; idempotent by chat:message) or in «Клієнти → Чати» (components/admin/ChatPanel). Bot guards:
  honeypot, ≥2 s fill, rate limits, no links first, Turnstile if TURNSTILE_* set. Settings: Footer → contact
  button → chat. AI seam: lib/chat/ai.server (returns null).
  The window: ChatWindow (view) + useChat (state, polling, start / send / rate). Check: smoke chat.spec (desktop +
  phone: empty «Почати чат» marks the fields, a wrong contact is marked on leaving, a filled form starts the thread).
- Recommendations (lib/recommendations.server; «Для вас» block = blocks/ForYou + /next/for-you forYouIDs, browser history only): cart carousel = CheckoutSettings «Рекомендації → Кошик» (else hits; GET
  /next/cart/recommend); «Часто купують разом» = product «Купують разом» → co-purchases from orders (cached, tag
  `recommendations`) → «Схожі товари» → same category; checkout «Додати до замовлення» (components/checkout/CheckoutAddons).
- «Купують разом» (2026-12-08, variant A): components/product/BoughtTogether (photos + «+», checklist, «Вистачає на»
  = products.landing.supply, one button «Додати N товари · економія»). Picks: lib/recommendations boughtTogetherIDs (own
  list → Categories.complements → co-purchases sharing a category → related → same leaf). Set discount
  CheckoutSettings.together.percent (empty = none), products.noSetDiscount excluded; the claim together-<product id>
  is priced by lib/together.server togetherDefs beside bundleDefs (not gated by the bundles app); /bundle/together-<id>
  → the product's #together. Demo data: `pnpm demo:together`.
- «Зауваження» (2026-12-08): role tester «Тестувальник» (job remarks = every staff role; a tester's /admin → /admin/remarks).
  Collection remarks (text, status new/progress/fixed/wontfix, path, pin json = CSS path + fx/fy in the element + page
  point, screen, device, authorName, replies; author / reply names set in its hook; Telegram alert on create). Storefront:
  components/Remarks (gate: staff only, not in frames; ./Layer is its own chunk: right-edge tab, below 1024 px a slim one in the left margin so prices stay visible (2026-12-22), picker, pins, ?remark=<id>),
  REST /api/remarks. Admin: components/admin/Remarks (tabs, cards, status, replies), menu badge = new ones.
- Chat assistant training (2026-12-09): collection chat-knowledge «База знань» (question → answer, product, active,
  source) read FIRST by lib/chat/ai.server (all entries up to 80, else word-stem matches pickKnowledge; the answer
  names the entries it used); the product context has actives, supply, rating, reviews. /admin/assistant =
  components/admin/Assistant (test box POST /api/chat-knowledge/try, «Не допомогло» = messages.rating down, the base).
  Buyers rate AI answers 👍/👎 in ChatWindow (/next/chat action rate; 👎 → Telegram + needsReply). ChatPanel «У базу
  знань»; Telegram «/kb [text]» as a reply (thread messages keep their bot copies in tg «chat:msg,…»). ai-settings
  chatModel → askAI({ model }). Demo base (26 CHOICE buyer questions, researched on choice.ua + resellers): `pnpm demo:knowledge` (scripts/data/chat-knowledge.ts; TRY=1 also asks a few).
- Scale (2026-12-09, docs/scale-test.md): `pnpm scale seed|serve|bench` on data/scale/shop.db (:3300). SQLite needs
  statistics (lib/db/optimize.server: onInit, nightly, after imports); sorts need an index and a tie-break in the same
  direction; hot reads of ALL products go through plain SQL on SQLite with the Local API as fallback
  (catalog/scope.server scopeFromSql, categories/tree.server productCounts — check with scripts/scale/check-scope.ts);
  SQL_SLOW_MS=<ms> logs slow statements. Never read every product through the Local API on a request path.
  Live load test (2026-12-16): scripts/scale/ramp.mjs <base> <ssh host> [steps] [s] — load.mjs steps with --db / --no-writes
  / --tag=live, server load after each step, stops at p95 > 5 s or > 2 % errors → data/scale/ramp-<date>.json.
  Round 2 (`pnpm scale orders|load`, scripts/scale/browse.mjs): a period's orders for the admin / co-purchases / social
  proof go through lib/orders/periodOrders.server ordersSince (SQL on SQLite); Kyiv days via lib/analytics.server kyivDay
  (one shared Intl formatter — never toLocaleDateString({ timeZone }) in a loop); order-driven caches are marked stale
  with revalidateTag(tag, 'max'), not expire 0. One process ≈ 8 rendered pages/s.
- Smoke for the other clients' shops (2026-12-22): `pnpm test:smoke:clients [client …]` (scripts/smoke-clients.mjs) builds
  each client's shop (its apps, theme, own components) and runs the storefront smoke on it, ~4 min each; tests of an app
  the client doesn't have are skipped (tests/smoke/fixtures needsApp / needsDefaultCard); tests/smoke/client.spec checks
  that such apps are really gone. Run it before a release and after changes to slots, themes or features.
- Backups on the server (deploy/backup.sh, 2026-12-22): one copy a day for 14 days (KEEP) + the newest 5 (KEEP_LAST), so
  a few updates in one evening don't push the earlier days out; each copy is checked (quick_check, archives read) before
  it gets its name, a failed one deletes nothing. Check: tests/int/backup (the real script in bash).
- Kept catalogue pages are drawn at once, without the grey skeleton (2026-12-22): lib/settleHtml puts React's streamed parts
  in place before lib/pageCache keeps the page; an unknown format is kept as it came. Check: tests/int/settleHtml (real
  React output — rerun after a React / Next update), «view source» of /shop has no `<div hidden id="S:`.
- Ready catalogue pages (2026-12-22): /shop, categories and brands without filters come from memory — lib/pageCache,
  src/proxy.ts, dropped by lib/revalidate. Check: `curl -sI -H 'Accept: text/html' <site>/shop` twice → X-Page-Cache: HIT;
  tests/int/pageCache, tests/smoke/page-cache.
- Product page cache (2026-12-09): /products/[slug] is ISR (generateStaticParams [] + revalidate 600). Anything that
  shows on it must drop it: lib/productPages.server refreshProductPages / refreshProductOf / refreshAllProductPages
  (wired on products, variants, reviews, categories, discounts, shared-content, revalidateGlobal). Client parts read
  ?variant / ?option via components/product/ProductParams useProductParams — never useSearchParams() there (the
  build fails: «useSearchParams() should be wrapped in a suspense boundary»). Check a route stays ● in the build.
  Option clicks = selectProductParams (history.replaceState, no server request); a page opened with ?variant / ?option
  stays hidden (html[data-pv], components/product/variantFlag in the head) until the chosen variant is rendered; the
  gallery starts on the chosen photo in the server HTML.
- Search typos (2026-12-09): lib/search/fuzzy.server correctQuery (vocabulary of product / category titles, cached
  10 min); /next/search returns `corrected`, /search shows it under the h1; tests/int/fuzzy.int.spec.ts.
- Quiz AI pick (2026-12-09, app quizAi, off by default): Quiz global group ai {enabled, note (content-only read)};
  lib/ai/quiz.server quizAiOn / quizAiPick (answers = indexes, catalogue + filter lines, server checks price/stock,
  cache by PROMPT_V + quiz.updatedAt + answers — bump PROMPT_V after a prompt change); POST /next/quiz/ai;
  QuizClient `ai` waits ≤12 s on «ШІ підбирає…», a late answer is dropped (no swap under the buyer).
- Subscriptions (2026-12-09, app «subscriptions», off by default; docs/subscriptions.md): v1 = the buyer confirms each
  delivery. Choice in the browser (lib/subscriptions setSub, localStorage bh-subscribe) → `subscribe` in /next/cart/price
  and /next/checkout (+ subscribeConsent) → «Підписка» built-in discount (engine `subscription`) → placeOrder returns
  `subscribed` → lib/subscriptionStart.server startSubscriptions. Buyer page /subscription/<id>.<hmac> (POST /next/subscription),
  renewals = placeOrder with the 5th param `renewal` (orders.subscription {ref, seq}, channel «subscription»); job
  subscriptionsDaily (10:00) sends reminders; admin /admin/subscriptions + SubscriptionPanel (/api/subscriptions/:id/manage).
  Buy box = components/product/PurchaseOptions (switch + one tiles row: volume tiers ↔ plans, lib/subscriptions subPlans:
  own «30:2» → 1/2/3 packs by pack days / «Вистачає на» → shop intervals); only products marked «Дозволити» unless
  allProducts 'all'; demo `pnpm demo:subscriptions`. Fly-to-cart aims at the cart that is ON screen (CompactCart too;
  phones bring the header back via StickyHeader SHOW_HEADER_EVENT).
- Catalogue filters: components/filters (ProductFilters = state in the URL, sidebar, phone sheet, QuickChips; FilterGroups =
  the group looks; PriceRange = slider + histogram + ranges). Big catalogues (≥ SERVER_FACETS_FROM = 600, lib/catalog/scope.server):
  the page sends counts (lib/filters toFacetCounts), others come from GET /next/catalog/facets; test the path with
  FACETS_SERVER_FROM=1 pnpm test:smoke. Groups, order and looks come from the global «Фільтри каталогу»
  (lib/filterConfig, globals/CatalogFilters; Налаштування). Counts are linked (each group against the other choices); zero
  options grey (or hidden by the setting), options that change nothing hide. Desktop layout (setting): the column or «рядок зверху» = FilterBar (pill + dropdown per group, BareGroups draws bodies without headings; useEntries is the one list for both).
- Security (2026-12-09, review in docs/ROADMAP «Security review»): fetch staff-typed URLs only through
  lib/safeFetch.server (redirects checked, body capped); a custom list / view reading with overrideAccess checks the
  role itself (Payload opens a collection's list to anyone with any read access, e.g. buyers' own orders); buyer-facing
  fields that are the shop's notes get `access.read: allowField(job)`; never take the site's address from Host /
  X-Forwarded-* on a live shop (lib/checkout/origin, proxy self()); escape every name in e-mail HTML (lib/html esc).
- A new collection adds a column to payload_locked_documents_rels: drop that (empty) table with the server stopped
  before restarting, or the dev server may hang after the push —
  restart it (the data is fine).
- Info pages (about-us, delivery-and-payment, contact, faqs, return-policy, terms, privacy, certificates, production,
  reviews-about-us) are built from blocks by theme:import. Buyer cabinet / login / register redesigned (2026-12-03). Cabinet pages (2026-12-09) start with components/account/AccountHeading (h1 + one line);
  on phones the overview is the menu list (AccountSidebar), other pages get its switcher card «Мій кабінет · <розділ> ⌄»
  that unfolds the same list in place; the greeting / crumbs show only on the overview (AccountHello).
- «Скоро відкриття» (Shopify-like password page): global «Доступ до магазину» (globals/StoreAccess: closed, password —
  admin-only read, heading, text, opensAt countdown, notify form → Subscribers source coming-soon). src/proxy.ts rewrites
  storefront pages to /coming-soon (route group app/(soon), own root layout, components/ComingSoon) unless the signed
  httpOnly cookie bh-preview (lib/storeAccess: HMAC of PAYLOAD_SECRET + password version) is set; state from
  /next/store-access, cached 30 s. Password POST /next/store-access (8/10 min per IP); admins: /next/store-access/admin.
  robots.txt «Disallow: /» and an empty sitemap while closed; dashboard banner. Leave it OFF in the demo.
  «Режим демо» (2026-12-10, same global, hideFromSearch; `pnpm demo:mode on|off`): the site is open and orders work, but
  the proxy adds X-Robots-Tag noindex to every storefront page, the sitemap is empty, AI bots are blocked, IndexNow is
  silent (robots.txt still lets search engines crawl so they read the noindex). The public demo host runs with it ON
  (user: launch as a demo first, a friend tests real WayForPay orders later); smoke prepare turns it off.
- Landing pages = a category's own layout (Categories.layout): blocks OfferHero (first → its heading is the h1, the
  header keeps the breadcrumbs), Comparison, Invite (share link + QR), LeadForm (form-builder form in a card, Telegram
  alert), ImageFeatures; the CatalogGrid marker has a heading and «Фільтри» off (plain grid). Anchors: #catalog, a
  block's «Назва блоку» (latin) as its id. Example: /catalog/start-box (docs/start-box.md, scripts/lib/demo-start-box.ts).
  Partnership blocks (2026-12-06): SelfCheck, SavingsCalc (partner price = retail − %, whole hryvnias), Formats, Ladder,
  Mentor, FitCheck — category layouts only.
- plugin-seo is patched (patches/@payloadcms__plugin-seo@<version>.patch): its snippet preview stringified the form state,
  whose array RowLabels carry React's dev-only owner with the Payload instance («Converting circular structure»).
  Re-check the patch when updating Payload.
- Orders filters + «Мої вигляди» (2026-12-19): «Доставка / Оплата / Звідки / Період» (collections/Orders/listQuery
  ORDER_FILTERS, readOrderFilters / filterWhere — only known values; «Прямий захід» = no channel too; periods by
  calendar days from Kyiv midnight, lib/dates kyivDay / kyivMidnight), also in the CSV export; the shared filters row
  components/admin/ui/ListFilters (+ ui/listFilters.scss; products' ProductFilters wraps it); saved views ui/SavedViews
  (per person in Payload preferences saved-views-orders / -products, read with the page by lib/admin/savedViews.server,
  ≤ 12, a used name asks «Замінити?», name via ui/askConfirm askText; the query from checked values, lib/admin/viewQuery).
  Tests: tests/int/orderFilters, tests/smoke/saved-views.admin. Check: Замовлення → «Оплата: Накладений платіж» →
  «+ Зберегти вигляд» → «Усі» → click the chip.
- Variants fill row + SKUs (2026-12-19): «Для всіх: ціна · стара ціна · залишок → Застосувати до всіх», «прибрати стару
  ціну в усіх», «заповнити порожні артикули» (lib/variantSku: base from the product SKU or address + value codes),
  duplicate SKUs red and refused by POST variant-matrix (400), an old price not above the price amber
  (components/admin/VariantsEditor). Tests: tests/int/variantSku. Check: a product with variants → clear the SKUs →
  «заповнити порожні артикули».
- Ad title «Згенерувати» (2026-12-19): meta.shoppingTitle Field components/admin/ShoppingTitle — the feeds' formula
  (lib/shoppingTitle, brand = the product's category of kind «brand») + a length badge (70 visible / 150 max). The SEO
  length pills tinted by meaning (custom.scss: green / amber / red, empty grey by its 0% bar).
- Chat: the AI answers at night too (lib/chat/ai.server skips the «не на звʼязку» note when looking for the buyer's last
  word; a refusal reason is logged); «Чат без відповіді» reminders (2026-12-19): job chatReminders every 15 min
  (lib/chatRemind.server: 15 min of working-hours waiting, night messages from the opening hour, then hourly; posted as a
  reply in the thread's Telegram line; chat-threads.remindedAt, migration 20261219_120528_chat_reminded_at). Tests:
  tests/int/chatRemind. A question the assistant answered itself brings no reminder (2026-12-22, waitsForPerson).
- Chat in Telegram, one card per conversation (2026-12-22, user: «групувати якось можна?»): lib/chat/telegram.server
  syncCard edits the card silently, pingManagers rings only when a person is needed (assistant off / silent / handed
  over; lines within 3 min join one message), lib/chat.server afterBuyer decides. The assistant knows the
  cash-on-delivery prepayment and limit (codGuard codFacts). Tests: tests/int/chatTelegram.
  Review fixes 2026-12-23: every write of a thread goes through lib/chat/write.server changeThread (fresh read, one at a
  time); «a person is needed» is saved with the answer (kit callMark), so a call Telegram refused still brings reminders;
  one retry after 429; 10 s timeout in notify.server tg; reminders read all waiting chats; /kb on a call is about its line.
- One save bar (2026-12-19): any edit form with unsaved changes shows a bottom bar «Незбережені зміни» with
  «Скасувати» (askConfirm → reload via useLeaveQuietly) and the header's own save buttons (clicks #action-save-draft /
  #action-save); hidden while a drawer / dialog is open; not in orders and not in autosaved drafts (products, pages,
  posts: they save themselves, the bar would flash) — plugins/saveBar adds components/admin/SaveBar to every collection's
  edit.beforeDocumentControls and every global; the room under the fields is on .document-fields__main, so the sticky
  sidebar stays). Check: a category → change «Назва» → the bar → «Скасувати».
- Media folders (2026-12-18): Payload `folders` (payload.config: one kind of folder, read staff / change content;
  «Папка», «Назва папки»; uk texts «Редагувати: {{label}}», «{{label}} «…» буде видалено», folder move toasts;
  folderFieldsInUkrainian after buildConfig: the field label Payload hard-codes as «Folder» + Media's «Папка» Cell),
  collections/Media `folders: true`, migration 20261218_203147_media_folders (ALTERs with ON DELETE set null / cascade,
  so the dev push doesn't rebuild `media`), patches/@payloadcms__ui («Folders / Documents» → «Папки / Файли»,
  «Створити папка» → «Створити: Папка»), components/admin/MediaFolders (non-content staff: folder name as text,
  <html data-media-edit=0> hides ⋮ / «Додати: Папка»; Payload offered them and the server said 403 behind a green toast),
  custom.scss «Media folders» (phone header, dialog, two cards a row). Check: Медіа → «За папкою» → «Створити: Папка»
  → in «Усі медіа» click a photo's «Немає папки» → move it; as a manager the column is plain text.
- Product «Google і соцмережі» tab (2026-12-17/18): grey length pills (payload.config uk['plugin-seo'], custom.scss), «Як це
  виглядатиме в Google» (components/admin/SeoPreview), «Картинка для соцмереж» = tiles of the product's own photos
  (components/admin/SocialImage, the Field of meta.image; empty = the main photo, as products/[slug] generateMetadata;
  «Інша з медіатеки» = Payload's list drawer). Thumbnails: components/admin/ui/useMediaThumbs (also the gallery tiles).
  Check: a product → «Google і соцмережі» → click «Фото 2», reload → it stays chosen.
- Product form polish (2026-12-18, admin-ux pass d): one toast per action (components/admin/ui/soleToast), «залишок»
  in «Готовність» (ProductStatus/readiness), the form reopens on «Основне» (ProductStatus resets the remembered tab on
  leaving), «Знижка −N %» under the old price (HryvniaField + lib/sale discountPercent), AI buttons greyed out with the
  reason (GET /api/globals/ai-settings/status → lib/ai.server aiBlocked; AiWriters). Check: product → stock 0 →
  «Варто додати залишок»; old price 259 / price 205 → «Знижка −21 %».
- «Повернути як було» (2026-12-18): a product's «Історія змін» row → our dialog → POST /api/change-log/:id/revert
  (collections/ChangeLog.endpoints → lib/changeLogRevert.server; the rules in lib/changeLogRevert planRevert, tested in
  tests/int/changeLogRevert.int.spec.ts: once per row — `revertedAt`, refused when the field changed again, stock queue). lib/changeLog.server stores path + raw was / now for plain fields
  (ChangeRow.path); stock goes back by the change (mergeStock); orders' rows and products with a pending draft refused.
  UI: components/admin/ChangeHistory/RevertButton. Check: list quick edit price 229 / stock 50 → history → «Повернути»
  → 189 ₴ on the site.
- Product form on phones / tablets (2026-12-18): «Бренд / Категорії / Підбірки» after the price — CategoryPicker
  portals into components/admin/CategoryPicker/slot (ui field «categoriesHere») at ≤1024 px; gallery 4 in a row with
  one «← Раніше / Пізніше → / Прибрати» bar for the tapped photo (GalleryTiles, pointer: coarse). Check: 402 px → the
  brand select sits under «Залишок».
- richtext-lexical is patched too (patches/@payloadcms__richtext-lexical@<version>.patch): the table feature had English
  hard-coded («Table», «Insert row above», «Delete table»…) — Ukrainian strings in dist/exports/client/index.js (the
  bundle the import map loads) and labels for the «Нова таблиця» fields. Re-check it when updating Payload: `pnpm patch <pkg>@<new> --edit-dir data/patch-x`, apply the old patch (`patch -p1`, LF; the minified client bundle by exact string replacements), `pnpm patch-commit`, then `pnpm install` and grep the installed files (3.94.2 → 3.95.0 on 2026-12-10).

- Admin roles (2026-12-04): src/access/roles.ts — admin «Власник», manager «Менеджер», editor «Контент-менеджер»,
  developer «Розробник» (2026-12-08: content + jobs `setup` (owner too: apps, ads, Merchant, the move) and `develop`
  (offers apps: shop-apps `offered` overrides client.config); never orders, buyers, money, analytics);
  use `can(user, job)` / `allow(job)` / `allowField(job)` for any new collection, global, endpoint or admin view
  (views that read with overrideAccess must check the role themselves and render components/admin/NoAccess).
  New menu links in lib/admin/menu get a `job`. The old adminOnly / isAdmin / checkRole(['admin']) mean «owner only».
- «Обране» in the account (2026-12-05): users.wishlist (json, hidden, closed to direct updates) via GET/PUT /next/wishlist;
  components/Wishlist/WishlistSync (in providers) merges an anonymous list on login, then the account copy wins
  (bh-wishlist-owner marks a synced browser list); every change is PUT (debounced); /logout clears the browser copy.
- Accent words in headings (2026-12-05): «*word*» → Cormorant Garamond italic (components/Accent, .accent in globals.css);
  render new block headings with <Accent text={heading} /> and use plainText() where a heading is plain text.
- Marketplace feeds (2026-12-05): /feeds/{google,meta,rozetka,prom}.xml (app/(app)/feeds/[file]/route.ts, lib/feeds.server:
  loadFeed → googleFeed / ymlFeed); addresses in Налаштування (components/admin/Settings/FeedLinks). Marketplace
  categories (2026-12-07): Categories marketplaces.google / prom / rozetka (inherited from the parent; feature part of
  «feeds» — features `parts` work for collections too), Google picker components/admin/GoogleCategoryField over
  lib/feeds/googleTaxonomy.server (bundled google-taxonomy.en-US.txt).
- Supplier prices and stock (2026-12-05): collection Suppliers (Товари → Постачальники), lib/suppliers (parse.server: YML /
  CSV / XLSX; sync.server: match by SKU, plan, apply, lastRun; nightly.server: job supplierSync 05:00), panel
  components/admin/SupplierSync via POST /api/suppliers/:id/preview|apply. «Створювати нові товари» (createNew): unmatched
  rows → draft products (lib/suppliers/create.server: photos via sharp into Media, categories / brand by title, 50 a run). Test files: a CSV/XLSX + our /feeds/prom.xml.
- Data retention (2026-12-04): lib/retention.server, run nightly by the Payload job pruneOldData (src/jobTasks
  jobs, autoRun in the Next process; JOBS_OFF=1 off — the smoke server sets it) and by `pnpm prune`. New
  collections that grow with traffic get a rule there. Admin lists use components/admin/Pager.
- Set without a discount (2026-12-22): a builder with one tier of 0% (lib/bundles givesDiscount): the set stays together in
  the cart and the order (lib/discounts/engine plainSets, packaging and card work), no sum changes, other discounts and
  codes apply to its goods, no topGift; the builder shows the way to free delivery. Check: tests/int/bundles.
- Set as a gift (2026-12-06): Bundles global group gift (enabled, card, wraps = packaging products, hasMany → bundles_rels);
  lib/bundles.server bundleGift; components/bundles/GiftDialog; claim.gift { wrap, card } (lib/bundles cleanClaims /
  cleanCard — the server keeps nothing else); the packaging is an ordinary cart line (shown as the set card's last row,
  Cart/CartSets takeWraps); placeOrder writes contact.giftNote. /bundle = hub of all builders (app/(app)/bundle/page.tsx);
  builder pages switch between builders by their «Коротка назва» (short). Builders: repeat (units of one product)
  and variants (products with variants): a claim pairs products[i] with variants[i]; lib/bundles claimItems + lineFits
  are the one rule for the cart and the engine. Per builder: presets («Готові набори», bundlePresets) and topGift
  (def.gift → the engine adds a 1 ₴ gift line per set at the last tier, discounts/engine evaluate()).
- Smoke tests (2026-12-04): `pnpm test:smoke` (Playwright, tests/smoke, system Chrome; ~2.5 min) before every update —
  home, catalogue + filter, search, product, cart drawer, checkout with cash on delivery (desktop 1440 + phone 390),
  admin confirms the order, 404/sitemap/robots/blog. tests/smoke/server.mjs copies payload-shop.db to data/smoke
  (VACUUM INTO, read-only), prepares it (prepare.ts: test admin, no manager chats), builds into .next/smoke
  (NEXT_DIST_DIR + tsconfig.smoke.json: Next 16 locks .next/dev, so it runs beside `pnpm dev`) and starts on :3100
  with OUTBOUND_OFF=1 (lib/notify.server outboundOff: Telegram, e-mails, SendPulse, Checkbox, Turnstile only log
  «[OUTBOUND_OFF] blocked») and blank keys; the Nova Poshta directory is stubbed with page.route. Teardown fails the
  run if the dev DB's orders/users changed. A production build, not `next dev`: dev reloads pages on any src edit.
  `pnpm test:int` = tests/int (vitest: the OUTBOUND_OFF switch). SMOKE_SKIP_BUILD=1 reuses the last build.

- Categories admin (2026-12-05): «Категорії й бренди» = /admin/catalog (components/admin/CategoryTree: tree, drag order,
  brands, collections), endpoints POST /api/categories/tree/order and /tree/sync-menu (lib/categories/tree.server).
  sortOrder drives chips, /categories and the tree; the header menu is still the Header global (synced by the button).
  Stock: lib/stock.server (oneAtATime queue for checkout / cancel / refund / supplier sync, takeStock / returnStock,
  low-stock alert). A stock typed in the admin is a change to what the form loaded (lib/stock mergeStock; products'
  virtual hidden field inventoryBase, the variants table sends inventoryBase per row), so a sale isn't undone by «Зберегти».
- Order «Хронологія» (2026-12-18): orders' change-log hooks lib/orders/orderHistory.server (stage, payment, prepay,
  cancel reason, ТТН, delivery, receipt, sum, buyer name / phone, note; no row on create); the panel's / bulk saves
  pass context.changeSource = staffSource(req), NP / stale / WayForPay pass SOURCES; lib/orders/timeline.server merges
  them with createdAt, payment.log, refunds[], recovery.log, reviewAsk, reorder and sms-log (by number) → GET
  /api/orders/:id/manage `timeline` → components/admin/OrderPanel/Timeline. Order rows are read only by the «orders»
  job (ChangeLog read access). Check: tests/int/orderTimeline.int.spec.ts; an order's panel.
- «Історія змін» (2026-12-06): collection ChangeLog, written by lib/changeLog.server trackChanges hooks (products, variants,
  categories, pages, posts, discounts; add a collection = one trackChanges call + the «Історія» edit view). Draft autosaves (?draft=true) are
  skipped, a publish is compared with the published state; the source comes from req.context.changeSource ({kind,
  note}: takeStock / returnStock pass «Замовлення №…»), context.supplierSync, req.user, else «Імпорт / скрипт». Tab =
  components/admin/ChangeHistory. Don't give a Local API call both `req` and its own `context` inside a hook: it
  replaces the operation's req.context. Products keep 20 versions (maxPerDoc).
- Admin review (2026-12-05): «Довідка» /admin/help = components/admin/Help rendering docs/ADMIN-GUIDE.md (lib/admin/guide;
  keep the guide in step when the admin changes). Shared: lib/api.server (fail, jsonBody, routeId for endpoints),
  lib/admin/format (uahWhole / uahExact, kyivTime, cityShort, firstParam), components/admin/ui/AdminPage (template +
  role check + header for new views), lib/checkout/options (stage / payment labels and tones), Orders/listQuery
  tabWhere (dashboard tiles = list tabs). Fields: lib/slug (Ukrainian slugs, unique), HryvniaField (kopecks typed as
  hryvnias), LinkUrlField (link «Адреса» + catalogue picker), ReviewModeration. Order data is changed only through
  OrderPanel (form fields read-only). Throw ValidationError with `req.t` and labels so the message is Ukrainian.

- Category tiles «Бенто без фото» (layout bentoIcons): the tile's icon (blocks/shared/icons, category icons added) as a
  badge and a big drawing in a deeper tone of the tint (utilities/tone deeperTone: computed in JS, CSS relative oklch
  loses the hue of pastels in Chrome).
- Info pictures (2026-12-05): components/InfoVisual (delivery / payment / chat, drawn in em from container units) replace
  stock photos where a block's «Ілюстрація замість фото» (blocks/shared/infoVisual) is set; theme:import sets them on
  «Доставка й оплата» and «Контакти». The gift card form groups are numbered steps.

- Admin tables (2026-12-05): plugins/tidyColumns (last plugin) keeps «Колонки» to table-worthy fields (no ui / hidden /
  conditional / nested / rich text / arrays without a Cell); an empty cell is «—» (i18n noLabel). Products have a
  photo column (components/admin/GalleryCell), single relationships can use components/admin/RelationCell (Payload's
  cell showed populated values as empty). The categories table has crumbs and «Деревом | Таблицею» (CategoryViewSwitch). Bulk «Редагувати» offers only number / select /
  checkbox / radio / date / relationship fields (tidyColumns sets disableBulkEdit on the rest); drafts lists get
  components/admin/BulkStatusGuard (hides «Опублікувати» when every selected row is published, and the reverse).

- SEO generator (2026-12-06): lib/seo/generate.server (plugin-seo generateTitle / generateDescription / generateURL):
  templates from the item's data, random variant per click, 50–60 / 100–150 chars. Categories have meta.title /
  meta.description. lib/seo seoTitle: a title naming the shop or too long for « | shop» is rendered as written.
- Floating corner buttons rise above in-page elements marked data-floating-dodge (the footer bottom bar) and fixed
  bars marked data-floating-bottom (utilities/useFloatingLift).

- Product photos (2026-12-06): brand packshots from choice.ua (transparent 445×380 PNG, the only size there) put on
  the shop backdrop by scripts/packshot-backdrop.mjs and set as each product's FIRST photo by `pnpm photos:apply [dir]`
  (files «<product id>.png»; --replace, --undo; the old photos stay behind). 54 products done; sets, Start Boxes, the
  Bigger originals from the brand → same two commands.
  2026-12-06: the old green-backdrop studio shots are deleted everywhere (galleries, SEO images, stories, menu promos;
  files kept in data/removed-photos). Products without a CHOICE
  packshot (shaker, Start Box Beauty, eco sets, Festive Shine) were cut out with @imgly/background-removal-node
  (run from a scratch folder, not a project dependency) and put on the same backdrop by packshot-backdrop.mjs.
  Start Box Multi Brand and Healthy Slim: own photos from the brand's Epicentr listings (sets cut out, close-ups as is).

- Features (2026-12-06, docs/ARCHITECTURE.md step 1): src/features/catalog.ts lists switchable features (quiz, chat,
  feeds, popups) and what belongs to each; clients/bioharmony/client.config.ts turns them on. Off = hidden, never a
  schema change: plugins/features (admin.hidden, tab/group conditions set always, block chooser filter), menu subs
  `feature`, routes `featureGate` / `notFound()`, storefront `featureOn` / `blockOn`. FEATURES_OFF=a,b (server env)
  for tests. A new feature = one entry there + gates in its routes and components; check `migrate:create check` with
  it on and off. «Додатки» (2026-12-07): client.config = what a shop is OFFERED; the owner switches offered ones in
  /admin/apps (components/admin/Apps, global shop-apps json, POST /api/globals/shop-apps/toggle), else `defaultOn`
  (feeds default off). Also reviews (rating read empty by field hooks), recovery and bundles (bundleDefs empty);
  a feature's `paths` drop header / footer links to it while off (pathOn); «Вбудовані можливості» =
  features/catalog SETTING_APPS (bonuses, gift cards, volume, installments, SMS) switch their own CheckoutSettings
  `enabled` (lib/settingApps.server). The choice lives in memory (lib/features setAppChoices, loaded by payload.config onInit), so
  admin.hidden is a function. Smoke prepare turns every app on. A part (tab / group) listed by several features shows
  while any is on.
- Google Merchant Center (2026-12-07, app «merchant»): lib/merchant/api.server (service account key
  GOOGLE_SERVICE_ACCOUNT_FILE / _JSON, JWT → token, Merchant API products_v1, Ukrainian errors) + sync.server
  (loadFeed offers → productInputs, merchantHook on products / variants pushes ~10 s later, `sent` per product for
  deletes, nightly job merchantSync, refreshStatus). Global google-merchant (panel components/admin/MerchantPanel).
  Setup per shop: docs/google-merchant.md. A service account = the shop's own Merchant Center only.

- Ads tracking (2026-12-08, app «ads»): global ad-tracking (owner; GA4 id + MP secret, Google Ads AW + label, Meta
  pixel + CAPI token + test code, server GTM url); components/AdPixels loads tags after the cookie choice (public ids
  only), lib/ads/browser adEvent / adPurchase (thank-you); lib/ads/server: adContextOf at checkout → orders.ads
  (hidden), sendPurchase on placed (cash/bank) or paid (card), once; docs/ads-tracking.md. TikTok (2026-12-22): pixel +
  Events API the same way (lib/ads/tiktok.server); check: tests/int/ads.
  Addresses with a private key get no pixels, the thank-you page's key goes from the address to a cookie
  (lib/ads/privateUrl); one shape check of the ids for the shop, server and panel (lib/ads/ids).
- Shop move (2026-12-08, app «migration»): global shop-import (owner; panel components/admin/ShopImportPanel; file in
  data/imports/source.bin), lib/migration read.server (YML / Prom / Horoshop / WooCommerce / table → catalogue) and
  import.server (planImport report, runImport in the background: importKey on products / categories, variants via
  collections/Products/variantsEndpoint saveVariantMatrix, photos via lib/suppliers/create.server, 301 redirects); readers readYml / readTable
  / source, lookups existing.server). Check: tests/int/migration (snapshots), scripts/migration-golden.ts on two DB copies.
- Weblium move (2026-12-25): lib/migration/readWeblium.server (the store's CSV export: options, photos, page address and
  SEO, hidden → draft; one SKU on all variants = the product's SKU) → the same import; the product keeps its address, 301
  from /shop/<address>. Check: tests/int/migration.
- A client's own words and filters (2026-12-25): src/features/words.ts (buy box promises, small print, usage heading, drawn
  chat, consultant line, banks of instalments, the AI writers' rule; neutral defaults) and `filters` (labels of the form /
  purpose / features fields, lib/productFilters) from clients/<client>/client.config; BioHarmony's in clients/bioharmony/words.ts.
  The wheel and its button take --promo-* colours (globals.css, presets).
- Block «Товари зі знижкою» (2026-12-25, blocks/SaleProducts, migration sale_products): a grid of every discounted product in stock
  (the filter's own rule, keptScope), biggest discount first, for a sale page search engines may index — the filter
  /shop?sale=1 stays noindex. Lemika's /aktsiyi. Etsy is one of the footer's networks. Check: give a product an old price → it is on the page within 2 minutes.
- Etsy in the header (2026-12-25): the footer's Etsy network also shows «Ми на Etsy» at the right of the desktop menu row (from
  1024 px, gives way to the compact cart) and in the phone menu — Header/EtsyLink. Check: Lemika, any page.
- «Кольори під ціною на картках товарів» (2026-12-25, CheckoutSettings.variantDisplay.cardSwatches, migration
  review_product_card_swatches): hide = colours only on the product page and in the quick view. The cart writes a part's colour with
  its name «Колір коробки: рожева» (lib/swatch isPartColour, Cart/lines lineOptions).
- «Стіна відгуків», reviews typed in (2026-12-25): with «Адреса товару» they become photo cards in a slider beside a coloured
  card with the block's text (blocks/ReviewsWall/ProductReviews). Check: Lemika's home page.
- Colour dots on cards name what they colour (2026-12-25): a variant type like «Колір коробки» is written above the dots with
  the hovered colour (a plain «Колір» keeps the tooltip); type names: lib/variantTypes.server → ShopSettings typeLabel, look in
  components/ProductCard. The ring is inside the dot (a slider cut it). Check: Lemika /catalog/hotovi-nabory, hover a dot.
- /catalog → /shop (redirects.ts); the phone menu's «Допомога» shows Instagram when Telegram or Viber is missing (Header/MenuParts).
- Lemika's demo clips (2026-12-25): clients/lemika/fill/clips.ts makes 6 vertical WebM clips from the toys' photo series (sharp +
  Playwright's ffmpeg) for the home «Відео» block, until the owner gives the Instagram originals. Check: / → «Іграшки в дії».
- Another client's shop on the same VPS (2026-12-25): deploy/neighbour-update.sh, deploy/neighbour@.service, the matrix in
  .github/workflows/build.yml (Lemika → toys.bioharmony.com.ua, port 3002). Check: `systemctl status neighbour@lemika`.
- Checkout without a cart (2026-12-25): components/checkout/useNoCart → «У кошику поки порожньо» (was a blank page). A shop with
  OUTBOUND_OFF=1 and no Nova Poshta key offers the made-up directory (lib/checkout/carriers.server). Check: smoke checkout.
- «Рахувати весь кошик» (2026-12-26): set builders (bundles.builders.countCart; Lemika: kitchen, sorters) count each set by itself, a ready
  set as products.setPieces things; loose goods fill ONE set to its next tier (biggest gain), without sets they count together:
  lib/discounts/positions (benefit «groups» in propose), hints per builder in the cart (CartPrice.setHints → CartGoals), used by
  discounts/server, promoBadges.server (a ready set's own price and badge). Goods with an old price count but get nothing more.
  Goods under bundles.countFrom (₴, empty = none; Lemika 150) are in no set and no tier (CountingRule.minPrice, bundleDefs).
  Ceiling for all discounts of an order: checkoutSettings.maxDiscountPercent (engine `room` per line; sets, promos, codes, wheel, bonuses; not gifts or
  delivery). A wheel miss may be spun again after 7 days (next/spin RETRY_DAYS). Check: tests/int/positions, `pnpm test:discounts`.
- The cart waits for itself (2026-12-26): patches/@payloadcms__plugin-ecommerce@<version>.patch — «У кошик» pressed before the saved cart has loaded
  (a slow phone) or while the first one is being created adds to that cart; before, it started a new cart and the goods were lost. After a plugin
  update carry the patch over, then `pnpm install --no-frozen-lockfile` (patch-commit alone left the lockfile without it). Check: tests/smoke/cart.spec.
- Lemika's pasta (2026-12-26): six «Паста Rotini» → one product with «Колір коробки», old addresses 301 to the colour, «Кольорові макарони» in the
  kitchen: clients/lemika/fill/pasta (runPasta.ts on a filled shop). Check: /products/pasta-rotini-dlya-dytyachoyi-kuhni.
- AI on a copy that sends nothing (2026-12-26): AI_ALLOWED=1 beside OUTBOUND_OFF=1 opens Claude alone (lib/ai.server aiOff; never for guests).
  Lemika's AI settings and first «База знань»: clients/lemika/fill/assistant. Check: tests/int/outbound.
- Client Lemika (2026-12-25): clients/lemika (config, assets, fill/ = catalogue, pictures, pages, settings, article), preset
  `lemika`; its database, photos, sources and the admin login (owner.txt) in data/clients/lemika (not in git). Fill again: the
  command in clients/lemika/fill/index.ts (overwrites edits made in its admin). See: `pnpm client:preview lemika` → :3200.
- Theme (2026-12-06, step 2): presets src/themes/presets (colours light + dark, fonts, radius, grain; «bioharmony» =
  the globals.css values, a preset lists only changes), fonts src/themes/fonts (every face, variable --ff-<key>;
  only the default ones preloaded), global «Тема сайту» (site-theme: preset, accent, radius; Налаштування) →
  lib/theme themeCss → <style id="site-theme"> in both root layouts (html:root beats :root). Client default:
  client.config `theme`. Use theme variables, not hex: --primary, --heading, --brand / --brand-ink (drawings),
  --ink (dark panels), --cream. The storefront is light-only (providers/Theme); dark tokens wait.
  Theme editor (2026-12-08): /admin/theme = components/admin/ThemeEditor (job content; site-theme colors by
  COLOR_ROLES, fonts from FONT_CHOICES, grain; Header logo / favicon). Live preview: the storefront in an iframe with
  ?theme-preview=1 → components/ThemePreview (in the (app) layout) takes themeCss(draft) by postMessage into
  <style id="site-theme-preview">. A new font = next/font in themes/fonts (preload:false) + FontKey + FONT_CHOICES.
  Buttons: rounded-[var(--btn-radius)] (theme buttons pill / square), not --radius. Layout variants = attributes on
  <html> (lib/theme THEME_ATTRS / themeAttrs: data-header centered, data-card framed / centered, data-product reverse /
  even, data-footer dark) styled at the end of globals.css on hook classes (.header-row/-start/-search/-end/-nav,
  .product-card, .product-card__info, .product-main, .product-gallery, .site-footer, .footer-logo); the preview sets them live.

- Clients and slots (2026-12-06, steps 3–5): a client = clients/<client>/ (client.config.ts + optional theme/<Slot>.tsx);
  CLIENT in .env (default bioharmony). scripts/theme-link.mjs (predev / prebuild / postinstall / smoke) writes the
  git-ignored src/themes/active/: per slot of src/themes/slots.json the client's component or the default, and
  client.ts. Import slot components from @/themes/active/<Slot>, never straight from components/. Logic in hooks
  (useProductCard, useCartDrawer, useBuyBox) so a client's view reuses it. `pnpm client:preview <client>` = build +
  start on :3200 with data/clients/<client>/shop.db (relinks the main client after the build). tsc checks only the
  linked client: run `CLIENT=demo-clay node scripts/theme-link.mjs && pnpm tsc` (then relink) after slot changes.

- AI (2026-12-07): lib/ai.server askAI(payload, {task, system, prompt}) is the only way to call Claude (@anthropic-ai/sdk,
  ANTHROPIC_API_KEY server-only); global «Штучний інтелект» (ai-settings: enabled, model, monthlyLimitUsd; owner) chooses
  the model from lib/ai/models (prices; demo = Haiku 5.5), every call → collection ai-usage (tokens, $), panel
  components/admin/AiSpend. A new AI use = a task in TASK_LABELS + askAI with a template fallback. Used by the SEO generator
  and lib/ai/writers.server (FAQ, category intro, article draft; the chat assistant lib/chat/ai.server, Footer chat «ai»; smart search lib/ai/search.server on /search, ai-settings
  smartSearch; both and the quiz read lib/ai/catalogue.server: up to 300 products the whole shop, above it the 150 closest to
  the question by lib/ai/catalogueRank — check: tests/int/aiCatalogue, scripts/scale/ai-catalogue.ts; buttons components/admin/AiWriters; endpoints
  /api/globals/ai-settings/faq|intro|article|description, job content; review-reply, job reviews; product description
  editor features in collections/Products/features). Global «Пошукові системи й ШІ» (search-engines): AI bots in
  robots.txt, Google/Bing verification, llms.txt intro; IndexNow (lib/indexNow.server, hook on products / categories /
  posts / pages, real domain only).

- **«План блогу»** (2026-12-26): /admin/blog-plan (components/admin/BlogPlan) — topics (collections/BlogTopics: idea → queue →
  written / skipped), settings in the global blog-plan (on / off, 1–2 a week). lib/blog/plan.server: proposeTopics (catalogue,
  season, chat questions without phones), writeTopic (lib/ai/article.server composeArticle + articleCover.server → draft post),
  blogPlanDaily (job in src/jobTasks, weekdays 9:00 server time; queue → ideas → new ideas; Telegram; waits at 3 unread drafts). Rules in lib/blog/plan.
  Never publishes. ~$0.003 an article on Haiku. Planned publishing: Payload schedulePublish (queue «default», every 5 min) — a job can't
  refresh Next's cache, so lib/blog/hooks.server asks the shop itself (lib/revalidateSelf.server → /next/revalidate).
  «Читайте в блозі» on product pages: lib/blog/productArticles.server (tag product-articles). Covers from photos with a scene
  (not on the shop's backdrop) are cards in a row (cover.server sceneCover). JOBS_OFF=1 stops the job and the planned dates.
  Check: tests/int/blogPlan; `AI_ALLOWED=1 PREVIEW_JOBS=1 pnpm client:preview lemika` → «Написати зараз», plan a date.
- Blog pictures (2026-12-07): posts.heroImage «Головне фото» (16:9, article) + posts.coverImage «Обкладинка для списків»
  (4:3; utilities/blog postPicture = cover ?? hero for cards). components/admin/BlogCover → POST /api/posts/:id/cover
  (collections/Posts/coverEndpoint) → lib/blog/cover.server renderCover: products from their catalogue photos (the
  packshot-backdrop gradient divided out → white, multiplied onto the tint), list cover = lead product only. No icons
  (the user disliked them). Demo posts use free Unsplash photos (the user: blog pictures should look like a blog,
  not a product on a colour); the product cover is a fallback. Never import react-dom/server in the server graph (Next build error).
  Turbopack panic «exit code 0xc0000142» on a .scss = a Windows spawn failure cached by Turbopack: stop, delete .next/dev.

- A/B tests (2026-12-10, app «abTests»): collection ab-tests «Експерименти» (hypothesis, kind sections | theme, goal, split,
  page / category, sections json {blockId: a|b}, themeB) + ab-stats (visitors / carts / checkouts per test, variant, Kyiv
  day; atomic upsert like product_stats). lib/ab (shared: abBucket FNV hash of cookie bh-ab id, abScript = the head script
  in app/(app)/layout.tsx that picks the variant and injects CSS before paint, so cached pages hold both variants;
  ?ab=<n>a|b forces and isn't counted; chanceBBetter / abVerdict ≥ 14 days, 200 visitors, 30 goals), lib/ab.server (getAb
  cached tag ab-tests → RenderBlocks data-ab marks, a B-only section of a non-running test is left out; recordAb; orders.ab
  from cookie bh-abx at /next/checkout; manageEndpoint start / stop / apply = remove the loser's sections or set the
  theme option). Admin: AbPanel (results), AbSections (picker; GET /api/ab-tests/sections). Demo `pnpm demo:ab`
  (scripts/lib/demo-ab: «Хіти перед категоріями» on the home page); smoke tests/smoke/ab.admin.spec.
- Page builder (2026-12-10): /admin/theme tab «Сторінки» = components/admin/ThemeEditor/PageBuilder (pages: draft PATCH
  ?draft=true debounced, preview in draft mode via /next/preview, «Опублікувати»; category landings: «Зберегти»). Hidden
  sections = pages / categories `hiddenSections` json (utilities/visibleSections, no per-block field); sections carry
  data-block=<id> (ThemePreview «focus» scrolls to it, «refresh» = router.refresh). Quick fields and the block chooser
  come from lib/admin/sections.server blockCatalog (simple top-level fields, never conditional ones).
  2026-12-16 (admin UX A): drafts saved with ?autosave=true (one autosave version per session, not one per click);
  «Скасувати зміни» confirms and restores the latest published version (POST /api/pages/versions/:id; sections back to
  the published ones — hide → show — restore it by themselves when nothing else differs, no stray draft); template twin
  blocks (`legacy` in blockCatalog) hidden from the chooser; «Усі поля ↗» → #layout-row-N; the frame is refreshed once
  on its first «ready» (useThemeDraft — the first document showed another theme); phones start on «Телефон». The page
  form marks hidden sections «Сховано в конструкторі» (components/admin/BlockTitle). Pages list: PinnedHome above it.
  2026-12-19 (stage C1): a click on a section in the preview opens its row (components/ThemePreview «pick»: hover
  outline, click → «picked», links inside sections don't navigate; «select» outlines the open one); undo / redo
  (usePageBuilder past / future, typing in one field = one step, Ctrl+Z / Ctrl+Shift+Z outside text fields, reset on
  page change / discard); «+» on the line between rows inserts there (BlockChooser says where). Check: /admin/theme?tab=pages.
  C2 (2026-12-19): the open section's real fields — sections.server quickFields also gives upload, relationship (one
  collection, no filterOptions; titles by useAsTitle), array (rows with the same kinds inside), hints and required
  marks; ThemeEditor/builderFields (MediaField with Payload useListDrawer; RelField with its own title search builderSearch —
  Payload's drawer showed our products list view with price edits in the rows; RowsField). Text fields wrap and grow. Rich text and
  conditional fields stay in «Усі поля».
  C3 (2026-12-19): utilities/builderFrame inBuilderFrame — in the builder frame useIdle never fires (no chat window,
  popup, wheel), AdPixels and lib/analytics track / trackAb do nothing, ThemePreview hides [data-floating-contact] and
  [data-remarks-ui]; an opened slide row → «theme-preview-slide» → event bh-builder-slide → HeroSlider
  useBuilderSlide shows and holds it.
  C4 (2026-12-19): the chooser groups blocks (sections.server GROUPS → BlockInfo.group, catalog sorted by group; a
  new block falls into «Інше»), searches them, and «Готові секції» copies a section of another page / landing
  (ThemeEditor/index passes each target's sections in brief; builderSave sectionFrom + copyBlock, at the chosen
  place). One save model: ThemeEditor/builderSave (loadTarget / saveDraft / dropDraft / publishDoc) — landings keep
  their draft in Categories.builderDraft (json, migration 20261219_183457) via POST /api/categories/:id/builder-draft
  (lib/admin/landingDraft.server: only that column by SQL — a whole-category update raced «Опублікувати» and moved
  updatedAt; field read access «content» — the collection is public; `base` = signature of the live sections, the
  builder warns when the form changed them since), the preview opens them
  in draft mode and CatalogView renders the draft (lib/catalog/landingSections.server, relations filled by Payload's
  afterRead traversal at depth 1); «Опублікувати» writes layout + hiddenSections and clears it. Saves run in order
  (usePageBuilder saving / queued / gen): publish, discard and a page switch flush the waiting one first, an answer
  for the previous page leaves the new one alone. The chooser covers the whole builder (≤1100 px: a full-screen
  sheet); «Товари категорії» has no eye (without it the grid goes last); keys / frame messages in useBuilderEvents. Check: /admin/theme?tab=pages
  → a landing → hide a section → the preview loses it, the live page keeps it, «Скасувати зміни» brings it back.
  One section refreshed in place (2026-12-20): a draft that changes one section of a page (builderKit oneChanged)
  sends «section» to the frame; ThemePreview calls the server action ThemePreview/renderSection (the saved draft, staff
  «content», draft mode only) and ThemePreview/sections BuilderSlot swaps that section (RenderBlocks `rev` = the draft's
  updatedAt wraps each section in draft mode; a later full refresh takes over by itself). Anything else (order, hide,
  add, landings, a quiz + set pair) refreshes the whole page. Heading typed → shown: 3.3 s → 1.3 s (smoke
  pagebuilder.admin, 0.7 s of it the save debounce).
  The smoke test checks a POST with next-action and no RSC refresh; the open hero slide is sent again after a swap;
  renderSection sees the same neighbours as the page (RenderBlocks shownBlocks).

- Cache refresh from Payload hooks (2026-12-10): import revalidatePath / revalidateTag from `@/lib/revalidate`, never
  `next/cache` — Payload runs afterChange BEFORE its transaction commits, so a visit in between cached the old page; the
  wrapper repeats the call in next/server `after` (after the save).
- Speed (2026-12-10): plain <img> of our media go through `sizedImage(src, w)` (the optimizer, AVIF / WebP); parts that
  show later (popup, wheel, chat, admin bar, live preview) are next/dynamic client chunks loaded on idle / for staff /
  in a frame (utilities/useIdle). Server-side next/dynamic does NOT split client code with Turbopack (tried on
  RenderBlocks). After a deploy scripts/warm.mjs renders the pages and encodes the pictures (~2 min). src/instrumentation.ts (2026-12-24) makes Next read its
  picture cache right after a start: before, the first visitor waited 7 s for every picture (check: restart, first /_next/image answers in ms). Lighthouse on this
  PC drifts ±15 points with the machine's load (benchmarkIndex) — compare runs with a similar index, or PageSpeed.
  experimental.inlineCss stays OFF (it doubled the CSS inside every page: <style> + RSC data; next.config). «₴» is only
  in the latin-ext files of Inter / Archivo (Archivo has no glyph at all): a 1.4 KB Inter cut public/fonts/hryvnia-inter.woff2
  («BH Hryvnia» in front of the default stacks, globals.css + lib/theme) saves 118 KB of fonts per page. Favicon via sizedImage.

- Order composition (2026-12-15): lib/orders/composition orderComposition(order) is THE way to show an order's goods
  (thank-you / account components/order/OrderDetails, admin OrderPanel .op-group / .op-badge, e-mails linesTable): a set
  = one card with its saving once, pills (Підписка / Подарунок / Більше — вигідніше / product discount), summary rows.
  placeOrder tags lines[i].set {key, title, percent, wrap, card} from the engine's sets; older orders fall back to the
  «bundle» discount + contact.giftNote. Look and copy rules: .claude/skills/style-guide (use it before visible changes).
  Subscription lines are their own group first (kind «subscription»; subSummary = heading / state / what it means for
  this order, shared by all four places); the subscriptions come from lib/orders/orderSubs.server (originOrder or
  orders.subscription.ref) — pages pass `subs`, manage GET returns them. A set share on such a line stays in the set.
- Refunds run one at a time per order (refund.server executeRefund re-reads the order); MAX_LINE_QTY = 99 per line
  (lib/discounts/server priceLines refuses more). Certificate balances change only through giftCards.server (one queue).
  The checkout sends expectedGoods; placeOrder refuses (409) a higher server total. Sets keep their claim on the first
  line (orderLines tagSets), so editOrder re-prices them; «Купують разом» defs have `must` = the main product. A/B: while the app is off, B-only sections stay hidden (getAb).

- Code style (2026-12-15, user: «один стиль і підхід, рефакторинг»): THE rules = skill .claude/skills/code-style (frontend,
  backend, helpers to reuse, file size); the read-only agent `code-review` checks a diff against it. Held by tooling:
  `pnpm lint` 0 errors (CI build.yml stops on red; no `any`, ts-comments with a reason, max-lines 400 warn), pre-commit
  simple-git-hooks + lint-staged (prettier --write + eslint on staged files; NO prettier-plugin-tailwindcss — it cut spaces in class template strings),
  tests/int/client-imports ('use client' never imports *.server / node:). Research and audit behind it:
  docs/code-style-research.md, docs/code-style-audit.md; refactor steps in the ROADMAP work queue.

- «Отримане» from Nova Poshta (2026-12-15): job npTrackingHourly (:05, src/jobTasks) → lib/checkout/npAutoStatus.server
  npTrackingRun: shipped NP orders with a ТТН → trackParcels; received (codes 9 / 10 / 11 / 106) → «Отримане» via the
  normal update (stageRules, hooks); refused / returned → one Telegram alert; a waybill NP still has no parcel for (code 1) a day after NP's DateCreated → one
  alert «Посилку ще не передано Новій Пошті»; each step = a line in managerNote (also the
  alert's dedupe). Latin names → Cyrillic for the waybill (lib/checkout/npName). Tests: tests/int/npAutoStatus, npName.

- Delivery price on the method pills (2026-12-20): checkout «Спосіб доставки» shows under each name «≈ 75 ₴» (Nova
  Poshta, once a city is chosen: components/checkout/useDeliveryEstimate useDeliveryEstimates asks GET /next/delivery
  ?list=price for all three methods), «Безкоштовно» (branch / postomat when the order ships free) or «за тарифом»; the
  line is always there (no jump). Check: /checkout, pick «Київ», the pills' second line.

## The first plan (history) (user's words: "только главное", check it works and how it looks; all local)

1. **Ukrainian shop basics.**
   - Currency UAH: `ecommercePlugin({ currencies: { supportedCurrencies: [...], defaultCurrency: 'UAH' } })`.
     See the `Currency` type in `node_modules/@payloadcms/plugin-ecommerce/dist/types/index.d.ts` and `dist/currencies`.
     The template hard-codes `priceInUSD` in:
     - `src/app/(app)/products/[slug]/page.tsx`, `src/app/(app)/shop/page.tsx`;
     - `src/blocks/Carousel/Component.client.tsx`, `src/blocks/ThreeItemGrid/Component.tsx`;
     - `src/components/Cart/CartModal.tsx`, `src/components/checkout/CheckoutPage.tsx`;
     - `src/components/ProductGridItem/index.tsx`, `src/components/ProductItem/index.tsx`;
     - `src/collections/Products/index.ts` (defaultPopulate).
   - Admin in Ukrainian: `i18n.supportedLanguages` with `uk` from `@payloadcms/translations`.
   - Storefront texts in Ukrainian.
2. **Import from BioHarmony (Shopify) = the import/export check.** Products with variants, images, descriptions
   (HTML → Lexical: `convertHTMLToLexical` from `@payloadcms/richtext-lexical`), collections → categories,
   SEO title/description, maybe blog articles.
   - Source: Shopify Admin API of `bioharmony-demo.myshopify.com`. The client and auth are in
     `d:\MyNewWork\bioharmony\api\services\shopify.js` (client credentials; secrets in that folder's `.env.local`;
     run with `node --env-file=.env.local`).
   - Way: export to JSON there, import here with a Payload Local API script (`pnpm payload run <script>`).
3. **Design: look of Loyalty / BioHarmony** for the main pages first (home, collection/shop, product, cart).
   - Loyalty theme: `d:\MyNewWork\shopify-theme` (SCSS in `packages/ui`).
   - BioHarmony store copy: `d:\MyNewWork\bioharmony\loyalty-theme` (colors and fonts in `config/settings_data.json`).
   - BioHarmony palette (from its dashboard): bg #f5f4ef, surface #fff, line #e5e2d8, text #1c2a1d,
     muted #5c685a, accent #4a8a42, accent-ink #2f6a2a.
   - Screenshot desktop + phone (Playwright via `playwright-core` + system Chrome, as `shopify-theme/scripts/shots.mjs` does).
4. **Later, after the user sees it:**
   - port from `d:\MyNewWork\bioharmony\api`:
     - Nova Poshta: `routes/delivery.js` (cities and branches) and `services/novaposhta.js` (waybills, tracking, label);
     - WayForPay: `services/wayforpay.js`;
     - cash on delivery;
     - checkout recovery: `routes/draft.js`, `services/notify.js` (Telegram);
   - the React dashboard in `bioharmony/api/dashboard` → Payload custom admin views (Recovery, Orders with «Створити ТТН», Analytics);
   - fiscalization later (Checkbox).
- **Header buttons before the code is loaded** (2026-12-22): a press on the cart, menu or search while the page's code is
  still coming (slow phone, right after an update) is remembered by a small script in <head> (utilities/earlyPress,
  `data-early`) and done once the button works (utilities/useEarlyPress). Check: smoke early-press.spec (JS held back).
- **Site speed in «Аналітика»** (2026-12-22; user: «як у Shopify: швидкість сайту і просадки»): /admin/analytics?view=speed.
  components/SpeedTrack measures Core Web Vitals (next/web-vitals, loaded when idle, production only) → one beacon when
  the visitor leaves → /next/track → lib/speed.server recordSpeed → collection speed-stats (day × kind of page × device ×
  metric, a 13-step histogram, release + commit; 400 days). lib/speed: limits, p75, drops (≥ 2 days, ≥ 25 % worse than the
  two weeks before, past «good», ≥ 20 openings a day). View: admin/Analytics/Speed + SpeedPanel.
  Not counted: moves inside the shop (so the checkout has few openings) and visitors who left before the measuring code came
  (≤ 3 s after load) — slow phones look a little better than they are. Check: int speed, smoke speed.spec.
- **Demo shop with a history** (2026-12-22): `pnpm demo:shop fill [--from data/live-copy]|serve|remove` — a separate copy data/demo/shop.db with half a year
  of made-up buyers, orders, visits, requests, chats, reviews and speed up to this minute, on :3200, outside services off;
  login printed by `serve` (scripts/demo-shop/owner.mjs). Every promotion and app is on (scripts/demo-shop/promos.ts; `--plain`
  keeps the source's own), the real phone, e-mail, socials and the «official» claim are replaced (history.mjs SCRUB). For videos and to look at the numbers; staff and contacts of the dev
  DB are removed from the copy. Run `fill` again on the day of a recording. Never touches the dev or live DB.
- **Guest admin** (2026-12-23, `pnpm demo:shop serve --guest` = GUEST_ADMIN=1): the demo shop's copy open to anyone, read-only: the login
  page has «Увійти як гість» (BeforeLogin → /next/guest, cookie `shop-guest`), the visitor is the copy's made-up owner
  (plugins/guestAdmin auth strategy). Lets nobody in without the account demo@example.test, so the flag alone opens no real
  shop; still NEVER set it on a live one. Writes stop in three layers: lib/guest guestAnswer (API route, proxy: 403 with a
  toast), lib/guest.server sealDb (the Local API, letters, every writing method of Payload's db adapter), SQLite query_only.
  It refuses to start with real keys or without the made-up owner; outside calls are off by themselves; REST reads ≤ 300 docs, depth 2. A new endpoint that
  only reads but is a POST goes to READING_POSTS. The storefront opens by «Подивитися магазин»: carts live in memory (lib/guestCarts.server), the wheel gives the sector's shared code,
  an order is refused with a note. No remarks layer, no «Готовність до продажів», no «Створити» where
  opening the form saves a draft. Check: tests/int/guest; on :3200 open pages, press «Зберегти», the DB file stays the same.
  Its buyer's cabinet has orders, bonuses, a subscription and an address (scripts/demo-shop/cabinet.ts). A server page that
  writes while it renders fails for a guest: skip the write with guestMode() (lib/account.server; tests/int/guestAccount).
- **Public demo** (2026-12-23): https://demo.bioharmony.com.ua = the guest admin on the VPS beside the shop (/srv/demo, service
  `demo`, port 3001, no keys, no internet, refilled at 04:30). deploy/demo-update.sh <sha> after each shop update; deploy/README.
  Link preview: lib/guest DEMO_CARD + public/demo-card.png (redraw: scripts/demo-shop/card.mjs). A shared page opens after the
  sign-in button (guestTarget). Towns, branches and delivery prices without keys: lib/checkout/demoDirectory. Check: tests/int/guest.
- **Public limits** (2026-12-23, lib/publicLimits.server through plugins/publicLimits): Payload's REST for accounts (6 wrong
  passwords per account and 30 in all per address in 10 min, 10 sign-ups / reset letters an hour), site messages, carts.
  GraphQL is off. «Підтвердіть пошту» asks for the password (next/auth/verify, VerifyEmailForm): the link alone confirms
  nothing. Check: tests/int/publicLimits, tests/smoke/security-accounts.
- **Barcodes** (2026-12-23, lib/gtin): «Штрихкод» on the product («Google і соцмережі») and in the variants table → JSON-LD, Google /
  Meta / Rozetka / Prom feeds, Merchant; the check digit is verified. Check: tests/int/feeds.
- **Backups outside the VPS** (2026-12-23, on since 2026-12-24; turned on by deploy/offsite-setup.sh): deploy/backup-offsite.sh after the nightly deploy/backup.sh —
  encrypted rclone remote, the sent database is downloaded and opened, 60 days. Check: tests/int/backupOffsite.
- **Staff sign-in with a code from an app** (2026-12-23, off until a person turns it on in their profile): TOTP rules
  lib/totp.server, the gate lib/twoStep.server (Users beforeLogin: sign-in and new password alike; ten wrong codes in 10 min
  stop it; kept in payload-kv, not in the account, which Payload rewrites whole), endpoints collections/Users/endpoints, profile block admin/TwoStep, our own /admin/login page admin/StaffLogin
  (instead of Payload's). The owner turns a colleague's off; a locked-out owner:
  `pnpm owner:link <e-mail> --no-code` on the server. Check: tests/int/twoStep, tests/smoke/two-step.admin.
- **Saved address in the checkout** (2026-12-24): the newest address of the cabinet fills the empty fields once (name, phone,
  city, index, street / house / flat) — lib/checkout/savedAddress, components/checkout/useCheckoutForm. The cabinet's form:
  components/forms/AddressForm; «Видалити»: components/addresses/DeleteAddressButton. Check: tests/int/savedAddress, `pnpm test:smoke addresses`.
- **«Увійти через Google» for buyers** (2026-12-23): GoogleButton on /login and /create-account → /next/auth/google →
  callback; lib/googleLogin.server (PKCE, state, nonce, whose account it opens, the Payload session). Shown only with
  GOOGLE_LOGIN_CLIENT_ID / _SECRET (deploy/README); staff always use a password; users.googleId is server-only.
  Check: tests/int/googleLogin; with real keys sign in once as a new buyer and once with a taken e-mail.
- **«Повідомлення з сайту» list** shows who wrote and what (admin/FormSummaryCell, a ui column in plugins/index).
- **«Готовність до продажів» notices samples** (2026-12-22): admin/Dashboard/SetupChecklist + lib/admin/readiness — WayForPay's test
  merchant, a test Checkbox key («test…»), the offer (the page of «Сторінка оферти») and /privacy-policy when missing, unpublished,
  short or about a demo shop, reviews made by seed-demo (@demo.local). Check: tests/int/readiness.int.spec.ts, the admin home as owner.
- **Offer and privacy policy from templates** (2026-12-22): docs/legal/*.md + the seller's details in data/legal.json →
  scripts/legal-pages.ts saves drafts of /terms-and-conditions and /privacy-policy, the owner publishes. The law they follow and
  what to re-check: docs/legal/README.md. A new outside service or storage time → update privacy-policy.md.
- **Product page prices under a promo = the cart's** (2026-12-25): «2+1» / «2-й −50%» count in the quantity tiles
  (lib/discounts/promoBadges groupSum), «Разом вигідніше» takes its sum from the engine (components/product/useTogetherPrice →
  POST /next/cart/price) when a promo touches its goods. Check: tests/int/promoGroup.int.spec.ts; a toothpaste, a Green Max product.
- **Accessibility check** (2026-12-24): axe-core (the checker behind the score in Google PageSpeed) on 25 pages, the cabinet, the
  checkout with goods and the open windows, phone and desktop; a new finding makes the tests red. Accent text on a tinted
  background = `--brand-ink`, not `--primary`; a photo link beside a text link = `tabIndex={-1}` + `aria-hidden`.
  Check: `pnpm test:smoke a11y`.
