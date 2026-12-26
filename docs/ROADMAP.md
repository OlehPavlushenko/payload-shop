<!-- The plan after the prototype: weak spots to fix before selling the shop to clients, features promised to the
     user for later, and how updates reach clients' shops. Started 2026-12-02; tick items off with a date. -->

# Roadmap and weak spots

## Work queue (now) — the working plan lives here, not in the assistant's memory

Order agreed 2026-12-04. Update this list when something is done or the order changes.

Closed items move to docs/roadmap-done.md (/handoff). Keep this queue short: open work and decisions waiting for the user.

**TWO PARTS (user 2026-12-24) — this goes before everything below.** Goal: organic traffic, as high in search as possible, first
sales. No more polish rounds of the storefront; «далі по формі» = the next step here, and when a step waits for the user, say so.
- [ ] **Part 1: the public demo + LinkedIn post 1.** Ready (D:/MyNewWork/linkedin/payload-shop: post-1.md,
  post-1-comment.md); the user schedules it for Tue 2026-12-29 9:00 Kyiv and adds the first comment by hand right after.
  Pictures in order: 2-admin, 6-pagespeed, 3-order, 1-store, 5-builder (not 4-analytics, not 7-mobile). Post texts: in
  the user's own words and facts, shown in the chat, one version — not a set of variants. Then: help with comments.
- [ ] **Part 2: the real shop and organic search**, in this order:
  1. **May we sell and how** (user): CHOICE in writing — own shop, their names in ads, photos and texts, discounts,
     marketplaces; every supplement is in the public register (law 4122-IX, docs/market/bioharmony-launch.md 2.2).
     Waits for the user's yes: until CHOICE confirms, take «Офіційний представник CHOICE в Україні» off the live site
     (the top strip, set in the admin; ProductBuyBox.tsx has the words «Офіційний представник» too).
  2. **Real data** (user): FOP, keys, stock, Start Box prices, drafts; remove the 83 demo reviews. Then legal pages, products
     and prices checked against choice.ua, one real order with a receipt and a refund.
  3. **What people search for** (can start without the user — the next step): a keyword list → one page per query (product / category / article / partner landing). The study says:
     not CHOICE product names, but «як приймати / скільки курс / що обрати / порівняння» and «партнер choice».
  4. **Texts**: categories and main products in our own words (check how much repeats choice.ua), claims without treatment
     promises, an author with a name and qualification, sources (health is a strict topic for Google).
  5. **Open the site**: noindex off, Search Console, Bing, Merchant (free listings), GA4; launch-check, seo-check.
  6. **Blog flow**: topic from the keyword list → AI draft (lib/ai/writers.server exists) → checks (facts, claims, repeats) → a
     person approves in the admin → publish → IndexNow. Not published without a person: Google punishes mass AI texts.
     **Automation (user 2026-12-26: «автоматизацію блогу», for every client shop, Lemika first).** Same ANTHROPIC_API_KEY, no other key. Exists:
     a draft from a topic by a button in the post, SEO texts, cover from product photos, monthly $ limit, usage log. To build:
     (a) list «Теми для блогу» (question, status, category; AI proposes topics from the catalogue and the shop's searches, later Search Console);
     (b) a weekly job: next topic → draft + cover + SEO + product links, never a topic already covered; its own on / off and rhythm (1–2 a week);
     (c) Telegram to the manager «Чернетка готова» with a link → reads, edits, publishes or plans a date (scheduled publishing);
     (d) after publishing: IndexNow, links from the products to the article. Needs jobs on (JOBS_OFF is set on the Lemika demo).
  7. **Internal links**: suggestions article ↔ product ↔ category, a report of pages nobody links to.
  8. **Links from other sites**: by hand (catalogues, business profiles, partners, guest articles, the owner's social
     pages); AI prepares texts and a tracking list. No automatic posting on portals: link spam, a risk for the domain.
  9. **Weekly loop**: Search Console data in the admin — queries at places 5–20 → improve that page; real reviews after orders.

**Claude Code process (user 2026-12-15: «бест практики… як правильно налаштувати процес», docs/claude-process.md).**
- [ ] Try it for a few tasks: a rule should load by itself when its files are opened; `/doctor` shows the setup.

**Demo on a host (user 2026-12-10: «пока что запускаем как демо и без индексации»; later a friend gives WayForPay access
and tests real orders in the admin)** — the shop stays a demo: test payments, the «Демо-магазин» notices, orders work for testers.
- [ ] On the server (deploy/README.md): production .env (new PAYLOAD_SECRET, the domain, own Telegram bot, SMTP not gmail;
  WayForPay stays test), the DB + media moved, `pnpm clean:test`, `pnpm migrate`, Caddy HTTPS, nightly off-server backups
  (✓ R2 since 2026-12-24), launch-check agent on the live domain.
- [ ] Later (the user says): real WayForPay keys from the friend, `pnpm demo:mode off`, remove REMARKS_PUBLIC=1 from
  /srv/shop/.env (the demo shows «Зауваження» to every visitor since 2026-12-11; rebuild after), then «Only when the user says «є клієнт»».
- The server is the user's OWN shop (user 2026-12-10: «єто мой магазин будет, сейчас тестовий, потом настроем полноценно»):
  this VPS runs only BioHarmony — no client shops on it (a client gets their own VPS), except the Lemika demo (user 2026-12-25). The user wants to test the whole
  marketing loop on it before selling to clients — in this order once demo mode is off:
- [ ] SEO: Google Search Console + Bing (verification in «Пошукові системи й ШІ»), sitemap submitted, watch indexing / CWV.
- [ ] Google Merchant Center (app «merchant», docs/google-merchant.md) + free listings, then Shopping ads.
- [ ] Ads tracking (app «ads», docs/ads-tracking.md): GA4 + Google Ads conversion, Meta pixel + CAPI, TikTok pixel +
  Events API (built 2026-12-22, tested on a stand-in: the first live test needs the client's keys and test codes).
- [ ] Analytics: our «Аналітика» against GA4 / ad cabinets (orders, ROAS by channel from orders.ads / utm).

**Catalogue (catalog-qa agent, 2026-12-09)** — content, in the admin: 12 products without a brand, 6 without SKU (+15
variants), 6 only in a top section, 3 published with stock 0, duplicate meta descriptions (/2 & /53, /12 & /21 & /24), no
category meta descriptions; for marketplaces: Rozetka category ids on the 4 sections, characteristics on 17 products,
Prom portal categories.

**Client Lemika (from 2026-12-25): 3D-printed toys, moved from Weblium lemika.com.ua.** Demo on
https://toys.bioharmony.com.ua beside BioHarmony (user 2026-12-25; deploy/README.md «Ще один магазин на тому ж сервері»), locally
`pnpm client:preview lemika`; docs/FEATURES.md «Client Lemika». Possible plan (user): Lemika replaces BioHarmony on this VPS as the working case. The BioHarmony client likes
its look and functions and keeps them; small corrections may come.
- Decided 2026-12-26 (the owner's voice notes + the user): all discounts of an order together ≤ 15%; sets and kitchen toys 3 / 5 / 7 → −3 / −7 / −11% (the user; may grow later) over the
  whole cart, a ready set counts as the toys inside it; gift packaging from 1 500 ₴; free delivery from 4 000 ₴; the wheel and the bonuses STAY (the wheel
  mostly says «Спробуй ще», bonuses are for the repeat purchase).
- [ ] Bonuses that expire + a mailing about it (user 2026-12-26: «механізм, що вони згорають, і розсилка на це»). To design: how long they live
  (e.g. 90 days from the order), oldest spent first, the date shown in the cabinet and the checkout, letters 14 and 3 days before («у вас 85 ₴ до 12 березня»)
  through the existing jobs / channels, one letter per buyer, not to those who bought meanwhile; bonus-entries needs an expiry date and an «expired» entry.
- [ ] The owner confirms the packaging: its price for smaller orders (50 ₴ is our placeholder) and a photo (now a drawing).
- Later, only if stock is ever counted: a ready set as a real bundle that writes off each toy inside (now one product with «Скільки товарів у цьому наборі»).
- [ ] Waits for the owner: keep / change the other proposed promos (2nd item in «Разом», gift cards, instalments), the
  short product names, stock numbers (now 100 = not counted), the Etsy shop's address (now one listing), original videos of the Instagram reels (stories + «Відео» block), the reviews of the «Відгуки» highlight (they replace the 3 «Приклад відгуку» cards on the home page: must be gone before the launch) with the buyers' consent, the discounts of the 3 new set builders (−5 / −10%), the child's age for every toy (5 of 55 have it; then an age filter), seller details for the
  offer, privacy policy, WayForPay / mono / Nova Poshta keys, logo source, domain (the VPS: BioHarmony's for now).
- [ ] After that: launch-check, seo-check, 301 from the old addresses checked on the domain, noindex off.

**Left from the promotions check 2026-12-25 (visual-qa):** the catalogue's price filter counts usual prices, not an automatic −10%; the
gift button and the chat cover a price or a badge while scrolling on phones; 360 px: the active circle of «Здоров’я зубів» is
off the edge, the wheel's lower labels are cut; «Омега 3-6-9» and «будь-коли» break at the hyphen; Start Box Beauty Complex is sold
out in every variant; missing files theme-slide_2_desktop.webp / theme-slide_3_mobile.webp on the server (500). The user's «first
visit hangs» isn't explained yet: the server answers fast, look for their visit in the visits log (deploy/README.md).

**Later / waits for the user** (closed parts of these topics: docs/roadmap-done.md, «Archived 2026-12-24»)
- SMS: the owner checks the SendPulse package and the sender name «BioHarmony»; SMS stay on until then.
- Ask CHOICE for high-res brand photos (choice.ua has only 500 px) → new hero slides for desktop + phone.
- Code, when a file is touched anyway: fetch-in-effect places → utilities/api `useJson`; NewOrderForm getJson.
- A future «стерти дані покупця» job must also drop the «Хронологія» rows of kept orders (forgetOrderHistory).
- Newsletter stats (sent / opened / clicked) in the admin through the SendPulse API: idea, needs SENDPULSE keys.
- Later: Payload 4 (beta now) migration, dashboard widgets, a Puck pilot only for a separate «Лендінги» collection.
- [ ] «Сейф» in the admin (user 2026-12-10, idea; after the host): staff passwords for shop services (Nova Poshta cabinet,
  Checkbox, ad cabinets) — encrypted with a server key, by role, «who opened» log, a PIN only as a screen lock. The
  hosting / domain / e-mail / super-admin keys go to a password manager (Bitwarden), NOT here: the vault would live on the
  server it unlocks, and a 4-digit PIN is brute-forced offline in seconds if the DB leaks.
- Then the weak spots and promised features below, by value for a small UA shop.

## Next after «Купують разом» (user 2026-12-08: «примитивный конструктор как в Shopify»)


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
- [x] **AI on a big catalogue** (2026-12-22): up to 300 products the AI sees the whole shop as before; above that the 150
  closest to the question (lib/ai/catalogueRank: words in the title, sections, purpose, description; quiz filter values;
  «до 1000 грн»), then the best rated of every section and the list of sections. ~0.3 s at 10 000 products (first ~1 s).
  Left if a big client needs it: a question in words the shop never uses («млявість») gets only the best of each section.
- [x] 2026-12-22 **Subscriptions: research** → docs/subscriptions.md «Research 2026-12-22»: periods come from the product's supply
  (built), the bigger discount wins, no first-order percent; no code needed now.
- [ ] **Subscriptions v2 («Підписка», an app)** (user 2026-12-09: «плагін підписок… як автоматом знімати гроші й
  відправляти товар»; design: docs/subscriptions.md). Our own scheduler + WayForPay token CHARGE (variable amount, no
  CVV/3DS), retries +1/+3/+7 then pause; COD = an order to confirm 3 days before. Buy box «Разова / Підписка −10 %»,
  checkout consent, cabinet «Мої підписки» (skip, date, interval, pause, cancel in ≤2 clicks with one retention
  screen), signed links in reminders; admin «Замовлення → Підписки», order badges «Підписка · №N», «Найближчі
  списання», analytics. v1 (user 2026-12-09): every delivery confirmed by the buyer (reminder 3 days before →
  «Підтвердити» = pay by the usual WayForPay page / COD order), no WayForPay changes needed; auto-charge by token =
  a later switch once WayForPay enables tokenization / CHARGE for the merchant.

## What sells (research 2026-12-08, the user: «иногда кажется реклама только важна, а не сайт»)

Leading DTC beauty / supplement shops (Huel, Grüns, Seed, AG1, The Ordinary, Makeup.com.ua) + Baymard / Spiegel /
Klaviyo / Deloitte UA data. Ads decide how many come; the page, checkout and repeat orders decide what one buyer costs
(CAC = CPC ÷ conversion: 1.5% → 2.5% = −40% per sale; Google prices clicks by landing page quality, Meta by predicted
conversion). For consumables the profit is the 2nd–5th order. To do, by value:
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
    ✓ 2026-12-22 (user: yes) on live «Кожне нове замовлення» to
    Telegram is on and the backup files are private (deploy/backup.sh umask 077). The 83 demo reviews stay for now (user). (Done 2026-12-22: the setup checklist
    notices test WayForPay / Checkbox keys, a stub offer or privacy policy and demo reviews.)
  - On the launch day, in this order: .env keys → backup → `pnpm clean:test` (it sets stock to 100) → real stock → «демо» words
    (checkout notice, header announcement, /return-policy, home title, COMPANY_NAME) → demo mode and REMARKS_PUBLIC off → one real
    card order with a receipt and a refund → launch-check again.
- [ ] **BioHarmony launch: what the user decided (2026-12-22).** The domain stays bioharmony.com.ua, the Telegram bot and
  the mail (shop@ through SendPulse) stay as they are — nothing to replace. The user finds out about the keys and the
  FOP (WayForPay, Nova Poshta, Checkbox). Merchant and Search Console start after the user's last pass over the products.
- [ ] **Promotions are back on the live demo (user 2026-12-25: «максимально показать, що вже вміємо»)** — everything of the item
  below that was switched off on 2026-12-22 works again (2+1 on toothpastes, shaker from 1500 ₴, −10% Green Max until 2027-01-24, codes, «Більше —
  вигідніше», sets 10 / 15 / 20%, the wheel's money prizes, «Купують разом» and subscriptions 10%, bonuses 3%, old prices),
  plus the popup, the second body product −50% and payment in parts. Before real CHOICE sales switch them off again as the
  item below says; the state before: /srv/shop/data/before-promos-back-2026-12-25.db (settings only from it, not the whole DB).
- [ ] **BioHarmony launch: no discounts on CHOICE products** (user 2026-12-22: «запускать скидки для чойса нельзя»). Agreed
  and set on the live site the same day (backup /srv/shop/data/before-no-discounts-2026-12-22.db): «Більше — вигідніше»
  off; «Купують разом» 3% (the demo looks livelier); the wheel gives only free delivery (3 sectors of 10); bonuses 1%, up
  to 5% of an order, for registered buyers; codes REPEAT and PHOTO stay, all the other codes and automatic discounts off;
  sprouted grains ×3 = 1399 ← 1407 (3 × the official 469; the ×6 / ×9 / ×12 drafts the same way); no old prices on the
  Start Boxes (not on choice.ua, nothing to compare with). Set builders without a discount (live, no
  percents or free gift). ✓ 2026-12-22 (user: yes) subscriptions on live gave 10% on 7 products
  (an empty setting = 10%) → 0%, then the user asked to show a small one: 3% for the shop, 5% on Collagen Active, Omega
  Complex+ and Anti-Age Code (to be cleared with CHOICE or set to 0 before real sales). Left for the launch: the Start Box prices (the user knows the official ones), and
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
- [ ] **Security before the launch** (user 2026-12-23). Rules and routine: the `security` skill, agent `security-check`. Last full
  review 2026-12-09, everything added since on 2026-12-23 (fixed: an account on someone else's e-mail, limits on sign-in / sign-up /
  site messages, buyers' data in the Telegram of staff without orders, paying again for sent / refunded orders, GraphQL off).
  Accepted: happy-dom / dompurify advisories (not reachable, wait for Payload), no current password asked on a change,
  REMARKS_PUBLIC until the launch. ✓ 2026-12-23 a second step (code from an app) for staff sign-in: the owner and managers turn it on in the profile.
  ✓ 2026-12-23 backups outside the VPS: deploy/backup-offsite.sh, encrypted, on since
  2026-12-24 (R2 `shop-backups`, cron 04:00; restored from the passwords alone: database whole, 374 of 374 photos). VPS on 2026-12-23: keys-only SSH,
  firewall 22 / 80 / 443, app on localhost, .env and DB 600, automatic updates on; no fail2ban (passwords are off).
  2026-12-23 deploy/shop.service locked down (systemd-analyze 9.2 → 1.5: code, .env and scripts read-only, no other folders);
  ✓ on the live server the same evening (tried on a second port with a DB copy; the old unit: /root/shop.service.before-20261223).
- [ ] **SEO and launch check, 2026-12-23** (agents seo-check, launch-check: no blockers). Fixed the same day: the public demo
  asks search engines in no more (noindex, empty sitemap), barcodes for Google (field «Штрихкод», variants too), no shop
  name as a brand in the Google feed, /home → /, the demo's update runs nothing from the demo user's folder as root.
  From the user: barcodes from the packages; brands of 12 products (3 Start Box, Festive Shine, Серцевий ритм, Чиста кухня, Без
  плям, 2 Detox Box, Шейкер, bag, gift box); Google titles that say what it is (Melanin+, Chitosan+, Immune Formula, Anti-Age
  Code, Start Box, Detox Box); AI bots: all or only the search ones. On the launch day also: the home title and /certificates
  («демо-сторінка»). Done on the server 2026-12-23: /etc/ufw/before.rules
  rejects the demo user's connections to 127.0.0.1:2019 and :3000 (tested), the old settings copy in /root is deleted.
  In the morning of 2026-12-24: did demo-refill run at 04:30.
  2026-12-23 the demo seen as a LinkedIn visitor on a phone (visual-qa), fixed: link preview, towns and branches in the demo
  checkout, admin home on phones, hearts over the filter bar, tab titles, add-ons with the automatic discount, full-width orders.
  Left on purpose: contact buttons with a zero phone, «збережемо введені дані» in the demo checkout.
- [ ] **«Увійти через Google» for buyers** (user 2026-12-23): built (FEATURES), hidden until the keys are in the server's .env.
  ✓ 2026-12-24 on at the live shop; a real sign-in into an existing buyer account worked. Left to try: a brand-new buyer. ✓ 2026-12-23 the privacy
  template (docs/legal) says what Google gives us; Google asks for this page's address at the consent screen.
- [ ] **LinkedIn, two posts** (user 2026-12-23). 1) Now, before the launch: why Payload and what was built — text and pictures in
  D:/MyNewWork/linkedin/payload-shop, the public repo https://github.com/OlehPavlushenko/payload-shop-showcase (pushed 2026-12-23; local copy
  D:/MyNewWork/payload-shop-showcase; code stays private). Admin access: the public demo https://demo.bioharmony.com.ua (up since 2026-12-23, FEATURES «Public demo»);
  its link is in the post and in both READMEs (the READMEs wait for the user's look before the push). 2) After the real launch: SEO, feeds, Google Merchant with real numbers — keep the numbers from day one (GSC, GMC).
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

- [ ] **Run the launch-check agent** on the client's VPS before buyers come (.claude/agents/launch-check.md). On the
  demo (2026-12-09) it lists what a real launch must replace: WayForPay test merchant, demo bank requisites and the
  «Демо-магазин» checkout notice, demo legal pages (offer without the seller's details), managers not notified of orders,
  83 demo reviews (57 «Перевірений покупець» with no orders), demo users incl. the owner, a weak PAYLOAD_SECRET (✓ live is random, checked 2026-12-22), localhost
  addresses, «Demo» in the shop name, DEMO10 and wheel test codes, stock 100 placeholders, test Checkbox licence, SMS on
  without a key, SMTP_FROM on gmail, no Turnstile, a Telegram bot shared with another project, STRIPE_* / TWITTER_* in .env.

- [x] **Backups** (2026-12-03: deploy/backup.sh, nightly cron in deploy/README.md; 2026-12-22 a copy per day for 14 days, each checked, and a test restore of a nightly copy on the VPS: database whole, 363 of 363 photos; the off-server copy runs since 2026-12-24): nightly DB dump + media to another place (S3 / Backblaze), restore tested.

## Weak spots vs Horoshop / Prom / WooCommerce

- [ ] **Dropshipping** (backlog, user 2026-12-07: «заложить, делать когда будет реальный поставщик для теста»):
  (a) the shop sells a supplier's goods — orders marked for the supplier, the waybill with
  the supplier as sender; (b) the shop is the supplier — partner accounts, drop prices, a feed for droppers,
  their orders and payouts. Groundwork already there: Suppliers (prices, stock, new products from their lists),
  stock in one queue (lib/stock.server), Nova Poshta waybills. Plan when a supplier appears: product → supplier link
  (from the sync, by SKU), an order line «від постачальника» → the supplier gets the order (e-mail / Telegram /
  their API), the waybill from the supplier's Nova Poshta key as sender, the supplier's stock separate from ours.
  Estimate: (a) 4–6 days, (b) 8–12 days, plus a test with the real supplier.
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
- [ ] **ecommerce plugin is beta**: watch its releases; our order fields and checkout are our own, the plugin
  mainly gives products/variants/carts.

- [~] Not reproduced 2026-12-06 (empty / full cart, menu navigation; the agent ran while a broken build was being served). Bug (visual-qa 2026-12-06): hydration mismatch on /shop — a ProductCard badge «Новинка» in the HTML, «−10%» only
  on the client: «Новинка» counts days up to ShopSettings renderedAt, which can differ from when the cached product
  list was rendered (a product at the «Новинка» days boundary). Make the card's «now» come with the list itself.

## Promised features (the user's ideas)
- [ ] Shop migration service «з Shopify до нас» — see the section «Shop migration service» below (2026-12-06).


- [x] Clean-up and refactor (2026-12-04): template seed endpoint and Stripe removed, ~20 dead files, shared request
  guards (lib/http.server, lib/html, isAdminUser), one cart-lines parser (lib/checkout/lines), checkout / order panel /
  wheel / filters split into parts; −3 470 lines. Left: 59 lint errors (mostly react-hooks set-state-in-effect),
  header comments in 18 src/blocks files, the template e2e test (English UI + Stripe) → replaced with our smoke tests (2026-12-04).


- [x] Discounts engine (docs/DISCOUNTS.md, 2026-12-03): automatic discounts and codes on products / categories / brands,
  2+1, every N-th, gifts, free shipping, the best set for the buyer, per-line split on the order (refunds, Checkbox,
  WayForPay); cart and checkout priced by the same engine, badges; admin templates, one-off codes + CSV, «Перевірити
  на кошику», per-discount results. Left: «магазин платить до N ₴» for shipping, «товари-умова» for gifts.
- [x] Filters: colour swatches and size/volume chips from product variants (done earlier: source «Варіант товару»).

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
- [ ] Next for modules: more features in the registry (reviews, bonuses, gift cards, recovery, analytics), more
  slots when a client needs them (header, product gallery, checkout summary), section variants in the admin.
- [ ] **Features as Payload plugins** in a pnpm workspace (`packages/*`), each one a folder with its collections,
  endpoints, admin views and storefront components, switched on in `payload.config.ts` per client:
  reviews, spin wheel + popup, recovery («Незавершені»), analytics, admin dashboard, Nova Poshta, WayForPay,
  Checkbox receipts, buyer Telegram, quantity breaks, filters, shared content. A plugin brings its own migration.
- [ ] **Theme layer**: the storefront reads design tokens (colours, fonts, radius, shadows, spacing) from a
  «Тема» global instead of fixed values in globals.css; **presets** to start from — BioHarmony (paper + green),
  Мінімал (white + black), Бʼюті (nude + rose), Техніка (dark + blue) — each still editable.

## How updates work (several clients, each on their own VPS)

- The shop is **our product in one git repository**. Payload, Next and plugins are **npm dependencies** pinned to
  exact versions in `package.json`; we never edit `node_modules`. Everything custom is our code (collections,
  hooks, admin components, storefront), built on Payload's public extension points — so a Payload update doesn't
  overwrite it.
- **What can break on a Payload/Next update**: things we use that are close to Payload internals — the admin menu
  (`NavWrapper`, `NavHamburger` from `@payloadcms/next/client`), CSS overrides of admin class names
  (`custom.scss`), the beta ecommerce plugin's fields and hooks, our own sign-in page (admin/StaffLogin) and its code step (Users
  `beforeLogin` must still run after a new password: tests/smoke/two-step.admin). These are few and listed here; check them first.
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
