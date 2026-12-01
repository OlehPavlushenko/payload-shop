<!-- What the BioHarmony Shopify store (Loyalty theme, d:\MyNewWork\bioharmony\loyalty-theme) has that this
     shop doesn't yet, from a section-by-section inventory of the theme (2026-12-01). Tick items off as they land. -->

# BioHarmony parity: what is still missing

Check visually with `node scripts/compare.mjs "<shopify path>=<our path>"` (desktop + phone, pairs of section shots).

## Data (all readable with the current Shopify app scopes)

- [ ] Export + import product metafields `bioharmony.landing` (JSON: subtitle, volume, purpose, benefits, usage,
      actives, composition, results, free_from, cautions, tips, storage, source) — 55 products.
- [ ] Export + import `bioharmony.faq` (list of `bh_faq` metaobjects: question, answer) — 60 products.
- [ ] Compare-at prices (sale price + «−35%» badge), SKU.
- [ ] Category image/description; brand categories (choice-phyto, green-max, dobra-izha, pro-healthy, white-mandarin, biox).

## Product page

- [ ] `bh-product-landing`: subtitle + volume chip under the title; «Чому обирають» (purpose, benefits beside photo 2),
      «Як приймати / Як використовувати» numbered steps, «Що всередині» ingredient cards (6 + «Показати всі»),
      cards Склад / Важливо знати / Результат / Не містить / Поради, source note.
- [ ] Product FAQ «Питання та відповіді» (split layout) + FAQPage JSON-LD.
- [ ] «Часто купують разом» (checkboxes, running total, add all).
- [ ] «Більше — вигідніше» quantity breaks (1 / 2 −10% / 3 −15%) for bundle products.
- [ ] «Ви переглядали» (recently viewed, localStorage).
- [ ] Zoom lightbox; desktop floating sticky bar; low stock «Лише N» at 5; notify-me when sold out.

## Shop / collections

- [ ] Brand pages (story with video, grid, 3-photo promo grid, «Інші бренди»), /brands page.
- [ ] Collection SEO text (collapsed, «Читати далі») and «Варто знати» FAQ under the grid.
- [ ] Search results page (query h1, chips before search, filters sidebar, «Популярне зараз» when empty).
- [ ] «Load more» + 16 per page, grid density toggle.

## Cart

- [ ] Drawer: upsell slider (5 fixed products), promo code field, «after add» notification popup.
- [ ] One-page checkout (Nova Poshta / Ukrposhta / Meest, WayForPay / cash on delivery / transfer, draft autosave) — step 4.
- [ ] Thank-you / order status page.

## Global UI

- [ ] Search panel (full-width top sheet: popular terms, quick links, «Часто купують», categories; live results while typing).
- [ ] Promo popup (−10%, code PRIVIT10) and spin wheel (alternating, 7-day frequency, not on cart).
- [ ] Cookie banner (accept / decline / preferences) + «Налаштування cookie» footer link.
- [ ] Sticky header on scroll up; wishlist (heart on cards, /wishlist); quick view.
- [ ] 404 with search, two buttons and «Популярне зараз».

## Blog

- [ ] Blog: page header with search, tag chips, large newest post, «load more».
- [ ] Article: breadcrumbs, tags, reading time, table of contents, share links, related articles.

## Info pages (Shopify bodies are empty; content is in the page.* templates)

New blocks needed: page header band, stats, timeline, promo grid, rich text, reviews wall, image + text split
(image or video), FAQ stacked, contact (contacts + form).
- [ ] about-us, delivery-and-payment, contact, faqs, certificates, choice, production, uniq, reviews-about-us.
- Note: the theme says free shipping from 2 500 ₴ in most places but 1000 ₴ on about-us/delivery/contact/faqs — use 2 500.
