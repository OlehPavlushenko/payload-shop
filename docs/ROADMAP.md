<!-- The plan after the prototype: weak spots to fix before selling the shop to clients, features promised to the
     user for later, and how updates reach clients' shops. Started 2026-12-02; tick items off with a date. -->

# Roadmap and weak spots

## Work queue (now) — the working plan lives here, not in the assistant's memory

Order agreed 2026-12-04. Update this list when something is done or the order changes.

**Nova Poshta statuses (user 2026-12-15: «де позначати, що відправив, чи воно саме оновить статус?»).**
- [x] Latin buyer names go into the waybill in Ukrainian letters (lib/checkout/npName); NP name / phone errors in Ukrainian.
- [ ] Proposed, waits for the user's yes: an hourly job reads NP tracking for «Відправлене» orders with a ТТН and moves
  them to «Отримане» when NP says received (codes 9 / 10 / 11; for cash on delivery the money is then with NP), alerts
  the managers in Telegram on a refusal / return (102 / 103 / 108), and shows «Ще не здали у відділення» on the list
  after 1 day with NP code 1. Today «Створити ТТН» already sets «Відправлене»; «Отримане» is a manual click.

**Code style and refactor (user 2026-12-15: «стайл гайд коду для фронта й бека… скіл чи агент… обереш один стиль, рефакторинг»).**
- [x] Research → docs/code-style-research.md; audit of our code → docs/code-style-audit.md (2026-12-15).
- [x] ONE style = skill .claude/skills/code-style + read-only agent .claude/agents/code-review; lint 0 errors and in
  CI; pre-commit (simple-git-hooks + lint-staged: prettier + eslint); tests/int/client-imports. Prettier over the whole
  code (format-only commit in .git-blame-ignore-revs; prettier-plugin-tailwindcss dropped — it cut spaces in classes).
- [x] Shared helpers instead of copies: lib/sign.server (signed links; throws without PAYLOAD_SECRET), lib/phone,
  lib/dates KYIV_TZ, lib/plural everywhere, uahWhole in admin panels, lib/db/sqlite.server; fail() in 18 endpoints.
- [ ] Next steps, in order (each: tsc, lint, test:int, smoke; visual-qa where visible; own commit):
  1. Local API: explicit overrideAccess / depth in the 57 + 13 calls the audit lists (same behaviour, written out).
  2. Browser fetch: utilities/api (`api()` + `useJson()` with the stale-answer guard of useCodGuard) → the 10 admin
     fetch wrappers, then the 36 bare fetch-in-useEffect places.
  3. Split the big client components with a smoke / visual-qa check each: Remarks/Layer, BundleBuilder,
     ProductFilters, ThemeEditor/Editor, NewOrderForm (state → hooks, parts → files).
  4. Server: endpoints out of collection index files into collections/<X>/endpoints.ts; hooks' bodies into lib.
  5. Money / checkout files (placeOrder, discounts/engine, subscriptions.server, CheckoutSettings) last, with tests first.
  Later: typed lint for forgotten awaits (no-floating-promises) with suppressions; noUncheckedIndexedAccess in src/lib.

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
- [ ] Left from the checkout review: delivery price on the method tabs (needs an estimate per method: 3 requests, a
  second line in each pill) and an Ukrposhta estimate; default payment = COD? (the user decides).
- [ ] Visual QA, open: grid prices on one line (title line-clamp-2 + min-h); red CAPS checkout buttons vs green
  everywhere; /account/login empty strip; /contact form card gap; «Шукати» button colours; section heading sizes; date
  «р.» and straight apostrophes; product content errors (Collagen Active steps / units, Chlorophyll characteristics);
  8 gallery thumbs cut at 1440; «3 фото 1» pill; «Найвигідніше» badge squeezed; volume tiles on a sold-out product.
  Product 402: the chat button covers the price in «Разом вигідніше» while scrolling (visual-qa 2026-12-15).
- [x] «Зауваження» 4–10 (2026-12-15): COD prepay text, verify-email note, address save feedback + direct save,
  contact «sent» card, chat phone / e-mail field, subscription page (crumbs, cancel buttons apart from reasons, no «next
  delivery» when cancelled); subscription as its own group in the order. Admin «Забули пароль»: link lives an hour,
  resend after 60 s, the text says so.
- [ ] Before launch: REMARKS_PUBLIC off (the «Зауваження» tab covers content for every visitor on the demo).

**Admin pass (user 2026-12-13: «фронт уже выглядит солидно; админка сирая и очень сложно читается, особенно маркетинг и тема —
пройти по пунктам, посмотреть функционал, протестировать, докрутить, отключить лишнее»).** One section at a time, together:
I prepare each section first (screenshots at 1680, what every field does, what is unclear / duplicated / unused, test
result, proposal: keep / simplify / merge / switch off), the user goes through it, then I rework it. Order:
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
- [ ] 6. Листи покупцям і менеджерам (user 2026-12-14: «окрема тема — листи пошти налаштувати, поки не зрозуміло там що
  і як»): which letters go out, from which address, SMTP / a mail service on the client's domain (SPF, DKIM), the
  managers' list, how they look; explain it simply first, then set it up.
  Done 2026-12-14: Cloudflare DNS (one SPF = Cloudflare + SendPulse, DKIM sign._domainkey, DMARC p=none), Email Routing
  shop@bioharmony.com.ua → the owner's Gmail, SendPulse SMTP sender shop@ on the authenticated domain, live SMTP_FROM =
  «BioHarmony <shop@bioharmony.com.ua>» (was gmail); a test letter landed in the Gmail inbox. Left: the managers' e-mails
  in «Оформлення й доставка → Менеджерам», look at the «прийнято / відправлено» letters on a real order.
- SMS (user 2026-12-14): the owner is checking the SendPulse package and the sender name «BioHarmony» himself; SMS stay
  on until then (each order writes «не надіслано» to the SMS log).
Rules for the rework: plain Ukrainian labels with one-line hints, the common settings first and the rare ones folded,
no technical words, an example / preview where a setting changes the storefront; the Довідка (docs/ADMIN-GUIDE.md) follows.


**Demo on a host (user 2026-12-10: «пока что запускаем как демо и без индексации»; later a friend gives WayForPay access
and tests real orders in the admin)** — the shop stays a demo: test payments, the «Демо-магазин» notices, orders work for testers.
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
- [ ] Old note (left for the record): /about-us on phones: «Більше ніж магазин» has no
  top gap, a lone «від»; home 1440 «Фаворити клієнтів» big card with ~250 px of white; /faqs 1440 the chat button covers a
  question «+» at the screen bottom; the footer columns on phones are folded, so the active link shows only when opened.
- [x] Cart prices while the server answers (visual-qa 2026-12-10; done 2026-12-12): /checkout drew lines without the
  discount and the 1 ₴ gift line, then everything below moved (live: gift at ~650 ms). useCartPricing keeps the tab's last
  answer (sessionStorage bh-priced, cart + code) → the gift and discounts are there from the first paint.
- [ ] Left from the item above: the goals message could say «Подарунок ваш · ще N ₴ до
  доставки» when a lower goal is reached; on a phone the move dialog → /checkout may paint once at the old scroll.
  Cart carousel: the empty strip is the drawer body stretched to its footer with 1–2 lines, plus one-line titles
  (visual-qa 2026-12-12). 2026-12-13: titles take two lines there (prices on one line); the strip itself stays (moving the
  carousel down only moves the hole). The red order button vs a terracotta accent was the smoke DB theme; live is green.
- [x] For the demo: a NEW Telegram bot for this server — @bioharmony_shop_bot, token in /srv/shop/.env 2026-12-13 (the dev .env
  keeps @bioharmony_alerts_bot); then
  managers connect in «Оформлення й доставка»; optionally Cloudflare proxy (orange) + SSL «Full (strict)» + BEHIND_CLOUDFLARE=1.
- [ ] On the server (deploy/README.md): production .env (new PAYLOAD_SECRET, the domain, own Telegram bot, SMTP not gmail;
  WayForPay stays test), the DB + media moved, `pnpm clean:test`, `pnpm migrate`, Caddy HTTPS, nightly off-server backups +
  one restore test, launch-check agent on the live domain.
- [ ] Later (the user says): real WayForPay keys from the friend, `pnpm demo:mode off`, remove REMARKS_PUBLIC=1 from
  /srv/shop/.env (the demo shows «Зауваження» to every visitor since 2026-12-11; rebuild after), then «Only when the user says «є клієнт»».
- The server is the user's OWN shop (user 2026-12-10: «єто мой магазин будет, сейчас тестовий, потом настроем полноценно»):
  this VPS runs only BioHarmony — no client shops on it (a client gets their own VPS). The user wants to test the whole
  marketing loop on it before selling to clients — in this order once demo mode is off:
  - [ ] Speed first (in progress 2026-12-10): Lighthouse phone 90+ (images via the optimizer ✓, inline CSS ✓, warm-up after
    a deploy ✓, click feedback ✓; client code on demand ✓ (product page JS 248 → 116 KB gz); building on GitHub Actions ✓ 2026-12-11 — compile there,
    `generate` on the VPS with the real DB (deploy/fetch-build.sh; read-only token /etc/shop/github-token in place 2026-12-13:
    a whole update now takes ~65 s instead of 10–15 min; on this VPS run update.sh as shop with RESTART=: and restart `shop` as root)).
    PageSpeed 2026-12-13 home: phone 80 (LCP 4.1 s, SI 6.5 s), the hero photo starved by 6 full-size video posters, 5 story
    preloads React adds to every eager <img> and a 640 px logo preload; the hero <picture> had no preload at all. Fixed: card
    posters = lazy resized <img>, hero preloads itself per screen (react-dom preload + media), quality 90 → 75, srcset on
    review photos / story circles, logo at its real size, 24 px slider dots → home images on a slow phone 595 → 181 KB,
    LCP 2.9 → 1.9 s. Left: Next's own polyfill module (~2 KB gz), 40 KB render-blocking CSS (inlining doubled pages).
    Then: tablets (640–1023) take the desktop hero picture (the phone one is ~770 px or portrait), the story row is
    data-floating-avoid (gift / chat buttons fade over it on phones).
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
  - [ ] Ads tracking (app «ads», docs/ads-tracking.md): GA4 + Google Ads conversion, Meta pixel + CAPI. TikTok pixel +
    Events API is NOT built yet — add it to lib/ads (browser + server purchase) and the ad-tracking global.
  - [ ] Analytics: our «Аналітика» against GA4 / ad cabinets (orders, ROAS by channel from orders.ads / utm).
- [ ] SendPulse SMTP «click tracking» must be OFF (user's account): it rewrote links in our transactional letters to
  http://devtest.sendpulse.net/... (password reset, order, review, reorder links blocked by browsers). Our own letters'
  links carry utm and «Аналітика → Повернення покупців» counts what they bring back. Campaign stats (sent / opened /
  clicked per newsletter) in our admin through the SendPulse API — idea (user 2026-12-10), when SENDPULSE keys are on the server.
- [ ] «Сейф» in the admin (user 2026-12-10, idea; after the host): staff passwords for shop services (Nova Poshta cabinet,
  Checkbox, ad cabinets) — encrypted with a server key, by role, «who opened» log, a PIN only as a screen lock. The
  hosting / domain / e-mail / super-admin keys go to a password manager (Bitwarden), NOT here: the vault would live on the
  server it unlocks, and a 4-digit PIN is brute-forced offline in seconds if the DB leaks.

**Checkout friction (checkout-review agent, 2026-12-09)** — fixed at once: a city typed in Latin («Kyiv», «Lviv»)
gave «довідник не відповідає» (now transliterated, odd text = no cities, not an outage); the «−10%» popup opened over
the cart / while choosing a variant (now never after «У кошик» this visit, waits 20 s after a choice). Next, by sales won:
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

**Catalogue (catalog-qa agent, 2026-12-09)** — content, in the admin: 12 products without a brand, 6 without SKU (+15
variants), 6 only in a top section, 3 published with stock 0, duplicate meta descriptions (/2 & /53, /12 & /21 & /24), no
category meta descriptions; for marketplaces: Rozetka category ids on the 4 sections, characteristics on 17 products,
Prom portal categories.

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
     accounts («є клієнт»). Later if asked: TikTok Events API, Google Ads offline upload via the Ads API.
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
- [ ] **Catalogue / category pages** stay rendered per request (~150 ms of CPU: their filters are in the address). If a
  big shop needs more: cache the unfiltered page (no query) separately, or a second process with the rate limits and
  the stock queue moved to the database.
- [x] **Search with typos** (2026-12-09): lib/search/fuzzy.server — an empty match retries with the shop's own words
  (1–2 letters off, the start of a word, the wrong keyboard layout both ways); «Показуємо результати для «…»» in the
  header panel, the /search heading. ~100 ms at 10 000 products.
- [ ] **AI on a big catalogue**: lib/ai/catalogue.server sends at most 300 products (by title) to the chat, smart search
  and quiz pick — a 10k shop needs a pre-filter (the query's words / the quiz answers' filter values, then the best
  rated) before the AI sees the list.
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

- [ ] **Real keys and data**: rotate the shared secrets (Telegram bot, SMTP, Checkbox), real WayForPay and Nova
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
- [x] **Backups** (2026-12-03: deploy/backup.sh, nightly cron in deploy/README.md; off-server copy and a real restore test still to do on the first server): nightly DB dump + media to another place (S3 / Backblaze), restore tested.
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
