<!-- Archive of closed ROADMAP work-queue items (moved out of docs/ROADMAP.md to keep the queue short). Newest archive first. -->
# ROADMAP — done

## Archived 2026-12-15

**Nova Poshta statuses (user 2026-12-15: «де позначати, що відправив, чи воно саме оновить статус?»).**
- [x] Latin buyer names go into the waybill in Ukrainian letters (lib/checkout/npName); NP name / phone errors in Ukrainian.

**Code style and refactor (user 2026-12-15: «стайл гайд коду для фронта й бека… скіл чи агент… обереш один стиль, рефакторинг»).**
- [x] Research → docs/code-style-research.md; audit of our code → docs/code-style-audit.md (2026-12-15).
- [x] ONE style = skill .claude/skills/code-style + read-only agent .claude/agents/code-review; lint 0 errors and in
  CI; pre-commit (simple-git-hooks + lint-staged: prettier + eslint); tests/int/client-imports. Prettier over the whole
  code (format-only commit in .git-blame-ignore-revs; prettier-plugin-tailwindcss dropped — it cut spaces in classes).
- [x] Shared helpers instead of copies: lib/sign.server (signed links; throws without PAYLOAD_SECRET), lib/phone,
  lib/dates KYIV_TZ, lib/plural everywhere, uahWhole in admin panels, lib/db/sqlite.server; fail() in 18 endpoints.

**Project check 2026-12-15 (user: «попрацювати над візуальною частиною замовлення… скіл стайл гайду… перевірити весь проєкт»).**
- [x] Order composition: lib/orders/composition (sets as one card, pills, clean summary) on the thank-you / account page,
  the admin panel and e-mails; new orders carry lines[i].set. Skill .claude/skills/style-guide.
- [x] Fixed from the audits: double refund (per-order lock), a fully refunded certificate purchase blocks the certificate,
  quantity > 99 refused instead of dropped, A/B B-sections hidden while the app is off (home showed «Бестселери» twice),
  the «Додано» dialog shows the chosen variant's photo, the gift button steps aside from the price / «Зібрати набір»,
  the COD prepay line says the prepay is part of the total and shows the NP fee separately.
- [x] Money audit (2026-12-15): a fully refunded first order ends its subscriptions like a cancelled one; the checkout
  sends the total it showed (expectedGoods) and the server answers 409 «Сума змінилась…» when its total is higher (the
  summary re-prices); certificate balance writes in one queue (giftCards.server onGiftCards: spend / return / refund, a
  refund never credits more than the order took); «Змінити товари» prices sets again from the claim placeOrder keeps on
  the set's first line (tagSets), makes a 0-sum order paid, creates the bonus entry when the new sum earns one; a set's
  1 ₴ gift only while stock lasts per order (gift.left); «Купують разом» counts only with its main product in the cart
  (BundleDef.must); the Checkbox return receipt takes each line's discount from its stored total.
  Decided, not changed: a subscription discount stacks with a promo code only when that code allows «зі знижками на
  товари» (the owner's choice per code; the hint says so); cancelling a subscription stays possible at any time (the
  order card says it stays a one-off purchase with the discount; a lock-in would scare buyers more than it saves).
- [x] Checkout review (2026-12-15): phones get a bar fixed at the bottom «Разом · Оформити» (checkout/MobilePayBar →
  the order button #co-submit; hidden while it is on screen or a field is focused); free delivery reads «У відділення й
  поштомат» under the product's delivery line too (the cart already said so); the popup / wheel never open by themselves
  on /products or /bundle and wait 15 s after the cookie banner, the wheel's side button is gone from those pages; desktop
  CLS measured 0.037 (the footer seen while the cart loads — the placeholder now fills the screen); the e-mail and
  branch fields keep a hint line, so «Можливо, …?» and the branch address appear in place.
- [x] «Зауваження» 4–10 (2026-12-15): COD prepay text, verify-email note, address save feedback + direct save,
  contact «sent» card, chat phone / e-mail field, subscription page (crumbs, cancel buttons apart from reasons, no «next
  delivery» when cancelled); subscription as its own group in the order. Admin «Забули пароль»: link lives an hour,
  resend after 60 s, the text says so.

**Admin pass (user 2026-12-13: «фронт уже выглядит солидно; админка сирая и очень сложно читается, особенно маркетинг и тема —
- [x] 1. Маркетинг (reworked 2026-12-14: row labels, wheel preview + colour swatches, quiz question types, discounts «Де використовується» + personal codes tab, cookie banner / search panel / SendPulse moved to their places; check it together with the user): Знижки й промокоди · Подарункові сертифікати · Попапи, колесо, пошук · Підбір за 30 секунд ·
  Набори-конструктори · Реклама й конверсії · Експерименти (A/B). Review prepared: docs/admin-pass/1-marketing.md
  (waiting for the user's decisions: popup OR wheel, A/B off until launch).
- [x] 2. Тема сайту (/admin/theme: кольори, шрифти, сторінки / конструктор) · Шапка й меню · Підвал (reworked 2026-12-14,
  docs/admin-pass/2-theme-header-footer.md: tabs in Шапка / Підвал, logo only in the theme editor, popular searches →
  «Пошук на сайті», A/B sections marked in the page builder, previews always variant A, DEMO10 out of the running line;
  waiting: which social networks are real).
- [x] 3. Оформлення й доставка (reworked 2026-12-14, docs/admin-pass/3-checkout-settings.md: seven tabs by meaning —
  Доставка · Оплата · Знижки й бонуси · Підписки · Вітрина · Покупцям · Менеджерам; waiting: installments off until a
  bank is connected, the running line names carriers that are off).
- [x] 4. Додатки (reworked 2026-12-14, docs/admin-pass/4-apps.md: grouped by purpose, two columns, a «what it still
  needs» note per app from lib/apps/health.server; installments off; waiting: SMS off or pay the SendPulse package).
- [x] 5. Замовлення · Товари (reworked 2026-12-14, docs/admin-pass/5-orders-products.md: order page without the grey
  sidebar copies and the plugin's description, payment ids / receipt / UTM folded; product description rows read their
  text; reviews list with tabs, stars, ✓ and the text).
- [x] 7. Клієнти · Контент (reworked 2026-12-14, docs/admin-pass/7-clients-content.md: yes / no columns as «✓ так»
  everywhere (plugins/tidyColumns → BoolCell), page / category / product blocks folded with their heading in the header
  (lib/admin/blockTitles), rows inside blocks and shared FAQ read their text, «Відкрити в конструкторі» on a page,
  no «Створити» on site messages, the unused English «Contact Form» deleted).
- [x] 8. Аналітика · the rest of Налаштування (reworked 2026-12-14, docs/admin-pass/8-analytics-settings.md: form builder
  in plain Ukrainian with folded field blocks (lib/admin/formLabels), «Акаунти» tabs Команда / Покупці and whole role
  names, «ШІ-асистенти» shows «Дозволити» in effect, no server key names for the owner). The admin pass is done;
  next: e-mails (item 6) after the user decides.

**Demo on a host (user 2026-12-10: «пока что запускаем как демо и без индексации»; later a friend gives WayForPay access
- [x] «Режим демо» (store-access hideFromSearch, `pnpm demo:mode on|off`): noindex on every page, empty sitemap, AI bots
  blocked, IndexNow silent, dashboard reminder. ON in the dev DB that moves to the server.
- [x] VPS (2026-12-10): adm.tools «VPS 4G» (1 CPU, 4 GB, 40 GB NVMe), Ubuntu 24.04, 173.242.56.171, paid to 2027-01-10.
  Root login by the user's SSH key (added through the panel's WebSSH; PowerShell paste of the password failed).
- [x] Domain (user 2026-12-10): bioharmony.com.ua + www → the new shop (now Shopify: A 23.227.38.74, www CNAME
  shops.myshopify.com; the Shopify demo keeps bioharmony-demo.myshopify.com). DNS is at Cloudflare; api.* (Render) stays.
  Switch LAST, when the shop runs on the server: A @ → the IP, CNAME www → @, both «DNS only» first (Caddy gets the
  certificate); then unlink the domain in Shopify. No MX records on the domain.
- [x] Server install (2026-12-10, deploy/README.md): ufw 22/80/443, SSH keys only, 2 GB swap, Node 24.24 + pnpm 10.20
  (as user shop: `corepack prepare pnpm@10.20.0`; package.json packageManager now pins it), Caddy 2.11, timezone Kyiv,
  deploy key (read-only) on GitHub, code from a git bundle (54 commits not pushed yet: push only when the user asks),
  production .env (new PAYLOAD_SECRET / PREVIEW_SECRET; Nova Poshta, Checkbox test, SMTP, Anthropic copied; WayForPay,
  Telegram, SendPulse empty), DB snapshot with every migration marked applied (dev row removed), 361 media (349 orphan
  files left out), systemd `shop`, backups cron 03:30.
- [x] Live (2026-12-10): https://bioharmony.com.ua (A @ + CNAME www at Cloudflare, DNS only; the Shopify and api.* records
  removed — the old Shopify store has been off for months). HTTPS by Caddy, HSTS, noindex (demo mode).
- [x] Forms (2026-12-12): the lead form and /contact check a phone like the checkout (+380 and 9 digits, tidied on leaving
  the field), the same messages, room under each error, a failure says «Не вдалося надіслати…» without «Надсилаємо…».
- [x] Done 2026-12-12: /about-us gap above an image+text block whose drawing hides on phones, stat labels balanced
  (no lone «від»); /faqs «+» never under the chat button; the corner buttons judge footer controls by their text, not
  the full-width box (no blinking at 768); cart carousel «+» always shown; «Фаворити клієнтів» no longer has the gap.
- [x] Cart prices while the server answers (visual-qa 2026-12-10; done 2026-12-12): /checkout drew lines without the
  discount and the 1 ₴ gift line, then everything below moved (live: gift at ~650 ms). useCartPricing keeps the tab's last
  answer (sessionStorage bh-priced, cart + code) → the gift and discounts are there from the first paint.
- [x] For the demo: a NEW Telegram bot for this server — @bioharmony_shop_bot, token in /srv/shop/.env 2026-12-13 (the dev .env
  keeps @bioharmony_alerts_bot); then
  managers connect in «Оформлення й доставка»; optionally Cloudflare proxy (orange) + SSL «Full (strict)» + BEHIND_CLOUDFLARE=1.

**Checkout friction (checkout-review agent, 2026-12-09)** — fixed at once: a city typed in Latin («Kyiv», «Lviv»)
- [x] (2026-12-10: «≈ 95 ₴ на пошті» / «кур’єру» in the totals, the COD fee in the payment hint and under the total —
  lib/checkout/novaposhta.server estimate, GET /next/delivery?list=price, checkout/useDeliveryEstimate) Delivery cost before the end: «≈ 70–90 ₴ (оплата на пошті)» after the city (Nova Poshta price by city and weight,
  already used in OrderPanel); cash on delivery commission in hryvnias (≈2% + 20 ₴), shown in the totals.
- [x] (2026-12-10) The chosen branch survives switching carrier / method and back; new empty fields show no errors until the next
  submit; the branch's address as a second line (no «(до 30 кг на одне місце)» cut); «Будинок» error fits on phones.
- [x] (2026-12-10: Cart/RemovedLine; 44 px tap areas on the bin and −/+ — the rest still small) Cart: «Видалено · Повернути» for 5 s in place of a removed line; tap areas ≥ 40 px (remove, −/+, promo ✕,
  city chips, checkboxes, «Передзвоніть мені», «Змінити») without changing the look.
- [x] (2026-12-10: e-mail hint lib/emailTypos, phone placeholder; percent discounts in whole hryvnias — discounts/engine
  wholePercent; «Квартира» autocomplete address-line2, «Будинок» off) E-mail typo hint («Можливо, gmail.com?» for gmail / ukr.net / i.ua / outlook); phone placeholder «67 123 45 67»
  after a fixed «+380»; autocomplete on «Будинок» / «Квартира»; DEMO10 totals in whole hryvnias.
- [x] (2026-12-10: button «Закінчився», the quick-buy bar only after scrolling past; «Повідомити про наявність» =
  product/StockAlert: e-mail (POST /next/watch → product-watches.email, a letter when the stock is back) or Telegram) Product: a sold-out combination dimmed / crossed, the button «Повідомити про наявність» (not a cut «Немає в
  ная…»); the phone's quick-buy bar only after the main button scrolled away (it covers «Розмір» on the first screen).
- [x] (2026-12-10: the sheet shows «−5% за 2 шт.» and the free-delivery bar; desktop «Рекомендуємо» = 4; «Знижки»
  unfolds with «Акційні ціни» when the savings include sale prices; the 404 warning is React dev-only — the layout's
  head script, harmless) Small: «Додано в кошик» sheet explains «−5% за 2 шт.» and the free-delivery rest; 3–4 cart recommendations on
  desktop instead of 10+; «Ви економите» shows what it consists of; script-tag warning on the 404 page.

**The first numbered plan, steps 1–5 (2026-12-04 … 12-07)**

1. [x] Lint to zero (2026-12-04): 111 problems → 0 in our code, no rule turned off (state from useSyncExternalStore
   hooks in utilities/useBrowser and lib/useDiscountCode, adjusted while rendering or set in fetch callbacks; real
   types for any; header comments in the 18 src/blocks files); the last 2 `any` in lib/notify.server typed too:
   `pnpm lint` 0 / 0.
2. [x] Smoke tests (Playwright) replacing the template e2e test — see «Smoke tests» below (2026-12-04).
3. [x] Admin roles (2026-12-04): Власник (admin) / Менеджер (manager) / Контент-менеджер (editor), one table in
   src/access/roles.ts (jobs owner · orders · content · reviews · analytics · staff) used by collection/global access,
   the shop's endpoints, the admin menu, the home page (editor gets ContentHome, no orders/money), Settings cards
   and the own views (NoAccess). Manager: orders, unfinished checkouts, buyers, chats, subscribers, site messages,
   bonuses, gift cards, reviews; products read-only. Editor: products, categories, reviews, pages, blog, media,
   header/footer, discounts, popups, quiz, sets, catalogue filters, redirects, forms; no buyers' data. Owner only:
   accounts and roles, checkout/payments/fiscal/Telegram settings, store access, technical tables. Analytics (with
   revenue, no buyers' data) is open to all three — narrow it if a client asks. Fixed on the way: any signed-in
   user (a buyer too) could write redirects. Smoke test tests/smoke/roles.spec.ts. Later, if asked: per-person
   ticks (Horoshop-style) instead of three fixed roles.
3b. [x] Data retention and admin pages (2026-12-04): a nightly job (payload.config jobs «pruneOldData», 03:30;
   `pnpm prune` by hand; JOBS_OFF=1 turns the runner off) deletes guest / bought carts after 30 days, unfinished
   checkouts after 90, chats and form submissions after a year, daily product stats after 13 months
   (lib/retention.server). Orders, reviews, subscribers, customers are kept. Admin lists page by 25 with a shared
   components/admin/Pager (Замовлення, Покупці, Незавершені), the analytics products table by 20.
4. [x] «Look of 2026–27» pass (after lint, so the agents don't edit the same files), shown to the user as screenshots:
   - [x] Real videos instead of photo collages; the «Відео» block gets a wide 16:9 format (2026-12-04).
   - [x] Sections don't run into each other: the FAQ on a band with a «Консультант на зв'язку» card (2026-12-04).
   - [~] Section rhythm (2026-12-04): full-width beige bands under «Фаворити» and brands were tried and turned down
     («стало хуже»: zebra of tints, product photos muddy on beige, extra gaps). Kept: «Фон секції» on more blocks,
     green «Кошик». A design review proposed instead (to show the user before doing): no new tints — favourites stay
     white; quiz + set builder side by side in one row; categories as a bento of photo tiles; blog 1 big + 3 list;
     larger headings with an eyebrow; trust strip and brands with hairlines instead of fills; FAQ as an inset card;
     hero text without the white card. Rule: one full-width colour band (newsletter), ≤3 inset surfaces.
     Done 2026-12-04 (new look, part 1): quiz + set builder in one row (RenderBlocks pairs them); categories as a
     bento («Вигляд: Бенто» on the block; lifestyle photos from the library, scripts/lib/demo-home
     seedCategoryPhotos); blog as one big post + a list («Головна стаття + список»); section headings 28→44 px
     with the «Усі … →» link on the right; green «+» / «У кошику» on cards. Part 2 done 2026-12-04: trust strip and
     brands with hairlines (brands: as many columns as logos), FAQ as an inset beige card (home and category pages),
     hero as a split (text on a beige panel, the photo whole), catalogue header on a beige band with round
     sub-section photos, «Про розділ» SEO text under the products. Eyebrows over the home section headings (2026-12-04):
     «Надзаголовок» on product lists, category tiles, brands, blog, videos and the shop reviews; a green dot + muted
     caps (shared/SectionIntro Eyebrow; the green alone is too light for 12px text on beige).
   - [x] Quick view: short description, feature chips, 3 key specs, stock + delivery, quantity next to «У кошик»
     (2026-12-04).
   - [x] Bento for «Фаворити» (2026-12-04): product list layout «Бенто: хіт + відгук + відео» — the first product
     big (2×2 on desktop, full width on phones; ProductCard `feature`), two small ones, a buyer's review of one of
     them (BentoTiles ReviewTile: past the reviews slider's first 8, the longest; a short one as a large pull quote)
     and a muted looping video (fields «Бенто: відео»; reduced motion → the poster), then a row of four. A missing
     review or video gives its cell to a product. «Що вам потрібно сьогодні?» was already a bento (category tiles).
     Then (user's remarks, 2026-12-04): phones stop after the bento with a «Дивитися всі» button; the reviews slider's
     rating card stays put (SliderSection `fixed`); the set builder is a white card (the dark band was too heavy);
     breadcrumbs start with a house icon (components/HomeCrumb); --section-gap 56px on phones; brand pages like
     categories (header description, the story on white, «Про бренд» SEO text); the catalogue loads 24 at a time,
     phones show 12 of each batch until «Показати ще» (catalog/PhoneBatch).
     Product page: «Що всередині» opens 6 more per press (3 on phones), reviews 5 at a time.
   - [x] Mobile search (2026-12-05): full-screen sheet, rounded field with a clear cross and «Скасувати», «Ви шукали»
     (recent searches in the browser, «Очистити»), categories as round photos in a sideways row, quick links as chips.
   - [x] Mobile menu (2026-12-05): logo + round close, a search field (opens the search sheet), sections with round
     photos (an icon by name when none), a section opens its own panel (photo tiles, brand logos, the promo card),
     the cabinet as a card (guest: what an account gives; buyer: greeting + Замовлення · Обране · Адреси · Профіль),
     «Допомога з вибором» with the phone, hours, Telegram / Viber. Menu pictures go through Next's optimizer
     (utilities/sizedImage: ~3 KB instead of the 175 KB originals; the desktop mega menu too).
   - [x] Editorial headings (2026-12-05, the user chose Cormorant after a comparison with Playfair / Lora): one
     accent word in Cormorant Garamond italic 600, dark green — the editor wraps it in asterisks («Фаворити
     *клієнтів*», components/Accent; plainText() for aria/alt). Demo: the hero slides and four home sections
     (scripts/lib/demo-home ACCENTS). Heading fields in the admin explain it (blocks/shared/accentHint).
   - [x] Motion (2026-12-04): the card photo grows into the product page photo (React <ViewTransition> built into
     Next 16.4, lib/viewTransition: named only on the clicked card, so repeats on a page don't clash; Chrome/Edge/
     Safari 18+, others just open the page). Already there before: sections rise in on scroll (components/Reveal),
     «У кошик» flies the photo into the cart and bumps the counter (Cart/flyToCart), buttons press in. All off with
     prefers-reduced-motion. Chrome's phone emulation aborts the morph («Viewport size changed»): check it on a real
     phone.
   - [x] Social proof on the home page (2026-12-04): «Що кажуть покупці» right after the favourites — the reviews
     wall with source «Відгуки з магазину» (lib/reviewsWall.server: approved 4–5★, buyers' photos first, ≤2 per
     product, cached, dropped by the Reviews hooks), a slider opening with the green rating card (4,6 · 83 відгуки).
   - [x] AI assistant in the chat (2026-12-07): lib/chat/ai.server answers from the catalogue (prices, stock, actives,
     links), the page's product, delivery & payment, contacts; hands orders / returns / complaints to a manager; stops
     once a human writes, ≤ 8 answers per thread; 🤖 copy to the managers' Telegram; «пише…» and product links in the
     window; popups wait while the chat is open. Footer chat «AI-помічник» (on in the demo). ≈ $0.0005 per answer on Haiku.
   - [x] Smart site search (2026-12-07): lib/ai/search.server — a sentence-like query or an empty plain match on /search
     goes to Claude with the catalogue (lib/ai/catalogue.server: price, stock, sections, actives, shared with the chat);
     its pick replaces the results in its order with «✨ … · підібрав ШІ», or explains why nothing fits. Cached 6 h per
     query, 15 new questions/hour per IP; the header panel offers «✨ Підібрати за змістом запиту». ai-settings
     «Розумний пошук на сайті» (on in the demo). ≈ $0.001 per new query on Haiku.
   - [x] «Для вас» (2026-12-07): page block ForYou — the server renders «Новинки» (isNew first, gift packaging out),
     the browser swaps in the same place a personal row from recently-viewed + wishlist (GET /next/for-you,
     lib/recommendations.server forYouIDs: manager links, repeated co-purchases, «Схожі», narrow sub-categories
     weighted by size; the cart left out). No AI, no data stored. On the demo home after the reviews wall.
   - [x] Blog pictures (2026-12-07): posts have «Головне фото» (16:9, article page) and «Обкладинка для списків» (4:3,
     cards; falls back to the main one). «Обкладинка з товарів статті» draws both from the article's products
     (catalogue photos with their backdrop divided out, standing big on the section tint, no frames or icons — the
     user found icons and small fanned cards weak in thumbnails; the list cover shows the lead product only;
     lib/blog/cover.server, sharp, no AI).
     The user then said product covers don't look like a blog: the 5 demo posts now have free Unsplash photos
     (Unsplash License, no other brands in frame; originals git-ignored in data/blog-photos), the product cover
     stays as a fallback. Later: «Підібрати фото» in the post form (Unsplash API, free key). Tags: posts keep «Теми»; product tags wait (categories, brands and filters
     cover it) — revisit at 15+ articles with one shared «Тема» for posts and products.
   - [x] AI replies to reviews and product descriptions (2026-12-07): «✨ Чернетка відповіді (ШІ)» on a review puts
     2–4 sentences into «Відповідь магазину» (thanks + a tip from the product, or sorry + how to reach the shop; no
     refunds or gifts promised); «✨ Написати опис (ШІ)» writes Основне → Опис from the saved card into the product's
     draft (published on «Опублікувати зміни»). lib/ai/writers.server writeReviewReply / writeProductDescription,
     tasks review-reply / description, endpoints /api/globals/ai-settings/review-reply (job reviews) | /description.
   - [x] Visual QA pass over the whole storefront (2026-12-08, three visual-qa rounds at 360 / 402 / 768 / 1440): whole
     hryvnias in «Більше — вигідніше», the chosen variant's photo in «Купують разом», numbers / «Нова Пошта» / Latin
     names never split (utilities/tieNumbers, applied by Accent nbsp), product sections on one 1120 px edge, long
     «Склад» split into ingredients (ProductLanding splitComposition), the phone filter sheet keeps its groups while
     open (useEntries `keep`), gift-card preview under the heading, tablet bento 3 columns, footer intro in two
     columns, the gift button fades over the whole footer, drawings hidden on phones, hero captions centred.
4a. [x] Start Box landing («як стати учасником CHOICE», 2026-12-04): /catalog/start-box built from the category's
    own blocks (docs/start-box.md «Що зроблено»), partner discount −30% (the user's fact). Next when the user gives
    them: the real CHOICE referral link (block «Запросіть друга» → «Посилання») and the real sets' contents and prices.
    Round two (2026-12-06, after a look at other CHOICE partners' pages): partnership-first landing with six new
    blocks — «Впізнаєте себе?», savings calculator, formats, Welcome + qualifications, mentor + team stories, «Кому
    підійде» — and «CHOICE у цифрах» (Stats). Mentor, stories and the programme are demo texts (user: «фейк замути»).
5. [x] Next, agreed with the user 2026-12-05 (in this order):
   - [x] Marketplace feeds (2026-12-05): /feeds/google.xml (Google Merchant, RSS + g:), /feeds/meta.xml (Facebook /
     Instagram catalogue, same file), /feeds/rozetka.xml and /feeds/prom.xml (YML) from lib/feeds.server — published
     products, a variant = an offer grouped by product (item_group_id / group_id, colour and size), old price as
     sale_price / price_old / oldprice, stock, every photo, brand from the brand category, specs as params; cached an
     hour, empty while the shop is closed. Addresses with «Копіювати» in Налаштування (owner and content manager).
     Checked with an XML parser (74 offers, 15 categories); real acceptance waits for a client's Merchant / Rozetka
     account. Category mapping (2026-12-07): Categories «Категорії маркетплейсів» (marketplaces.google / prom /
     rozetka, inherited from the nearest parent) → g:google_product_category, Prom portal_category_id, Rozetka
     category rz_id; Google picker over the official taxonomy (en-US, ids are universal). Demo: BioHarmony sections
     and categories mapped to Google; Prom / Rozetka numbers wait for a client's accounts.
   - [x] Supplier price and stock import (2026-12-05): «Товари → Постачальники» (collections/Suppliers): a price list
     by URL or an uploaded file — YML, CSV (; , tab) or Excel .xlsx, columns found by usual headers or named; match
     by SKU (optionally by exact name); price as is or purchase + markup, rounded (гривня / на 9 / десятки); stock
     as a number or «є / немає» (→ a set number / 0); goods gone from the list → 0 if chosen. The panel
     (components/admin/SupplierSync) previews first: counts, a table old → new with %, rows not found; a jump over
     the limit (default 50%) is held as «Перевірте ціну» until ticked. «Оновлювати щодня»: job supplierSync at 05:00,
     Telegram summary to managers. Links into the server's private network are refused in production. Tested:
     our own /feeds/prom.xml (57 by SKU / 74 with names, 0 changes), a CSV and an XLSX with changed prices and stock
     (preview, apply, held jump, revert), vitest tests/int/suppliers. Later if asked: several suppliers for one
     product (cheapest in stock wins), supplier SKU ≠ ours (a mapping column), Google Sheets links.
   - [x] Global storefront visual and front-end audit (2026-12-05): four agents on a production build (:3100, DB copy)
     — home and chrome, catalogue, product → checkout (3 test orders), content and account (a buyer registered) at
     390–1680. No sideways scroll, page errors or broken links anywhere. Fixed: the gift button (an edge tab that
     covered text and, with its invisible label, blocked the filter sidebar) → a round bottom-left button paired
     with the contact one, lifted above bottom bars (utilities/useFloatingLift); the compare pill in the bottom
     centre; footer: room at the end for the corner buttons, the bottom bar no longer wraps at 768, the e-mail
     breaks only after «@»; promo popup waits for the cookie answer; «Додано в кошик» and the drawer's
     «Рекомендуємо» show the discounted price (automatic discount, «Більше — вигідніше»); a sold-out product page
     no longer scrolls sideways; courier checkout no longer promises free delivery, thank-you / e-mail payment text
     per method, Ukrposhta «індекс»; carrier directory down → «Спробувати ще раз» + choose another carrier;
     registration when the mail server fails says the account exists and offers to resend; contact form keeps its
     height after sending, checks the phone, «Електронна пошта»; 16 px inputs on phones (no iOS zoom; ui/input 44 px
     tall there); SMS promises on info pages replaced (ТТН by e-mail / Telegram); blog posts' old /shop?category
     links; partial stars for 4,6; announcement bar fits at 390; trust bar padding; Esc in desktop search closes it;
     stronger mega-menu promo gradient; hero heading at 1024; product lists skip sold-out items, the thank-you page
     skips what was just bought. Left as they are (low or by design): the filter chip row appearing above the grid
     on phones, the 2–4 s before a product page reacts on a slow device (bundle size; later), the compact sticky
     header, short demo legal pages, the blog contents rail, the account headings.
   - [x] Admin review (2026-12-05): agents walked the admin as manager, content manager and owner, plus a code
     review; every confirmed bug fixed and click-checked on a production build at 1680 and 390. Guide «Довідка»
     (/admin/help, components/admin/Help, from docs/ADMIN-GUIDE.md — one text). Orders: a stage can't skip past
     cancelled / refunded, «Відправлене» without a ТТН asks first, closed orders hide ТТН inputs and «Скасувати» on
     completed ones, toasts after each action, order data read-only in the form (changes only through the panel),
     extra tabs from the dashboard tiles (Оплата не пройшла · Чекають переказу · Зібрати й відправити), phone cards
     for orders / unfinished / buyers, bulk labels only for orders with a Nova Poshta ТТН. Dashboard counts and links
     match the lists, days count from Kyiv midnight; unfinished checkouts close when the same phone orders.
     Content: Ukrainian transliterated slugs kept unique (lib/slug), publishing a product needs a price, category
     and photo, an empty discount can't be saved, link fields get «Обрати з каталогу» (LinkUrlField), sums in
     hryvnias in gift cards and bonuses (HryvniaField), review buttons Опублікувати / Відхилити, images in blog
     posts, the SEO preview works on products, redirects and dates in Ukrainian, no API tab. Owner: staff accounts
     are created without a verification letter; hints say «передайте розробнику» instead of env names. Security:
     promo code guessing limited (20 codes / 10 min per IP), the dead /api/discounts/validate removed, buyers' words
     in reviews editable by the owner only. Shared helpers: lib/api.server, lib/admin/format, ui/AdminPage.
     Left for later: a manager connecting their own Telegram from the profile (done: Users «Мій Telegram»,
     NotifySettings MyTelegram, /notify/mine…); row labels in the Header / Footer arrays (done: RowTitle); block chooser previews; CheckoutSettings as tabs (long form); a few Payload strings still in English
     («Table» — done 2026-12-06, editor patch); stock without lost updates (done 2026-12-06: the admin form and the variants table save the stock as a change to what they loaded — lib/stock mergeStock — and the supplier sync writes through the stock queue; one Node process is assumed, a second one would need a DB-level decrement); Customers and discount stats read everything (paginate when a shop grows; Customers done 2026-12-06: lib/customers.server groups orders by phone in SQL, one page at a time; discount stats: only the period's orders + a lookup of its phones before it, not every order);
     split Orders/endpoints.ts and Dashboard (done 2026-12-06: Orders/endpoints/{manage,bulk,export}, Dashboard/data.server); one menu source (adminLayout / ShopNav / Settings — done 2026-12-06: lib/admin/menu); move the other own
     views to ui/AdminPage (done 2026-12-06: Покупці, Незавершені, Аналітика, Налаштування) and the shared styles out of OrderPanel (done 2026-12-06: components/admin/ui/controls.scss); the free-delivery sum in the header text (done 2026-12-06: AnnouncementBar follows the setting);
     Payload's own document header on phones (done 2026-12-06: title wraps, status wraps).
