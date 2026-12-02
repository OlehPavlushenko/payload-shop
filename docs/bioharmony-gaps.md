<!-- What the BioHarmony Shopify store (Loyalty theme, d:\MyNewWork\bioharmony\loyalty-theme) has that this
     shop doesn't yet. First inventory 2026-12-01; updated 2026-12-02 after the parity round. -->

# BioHarmony parity: status

Check visually with `node scripts/compare.mjs "<shopify path>=<our path>"` (desktop + phone, pairs of section shots).

## Done (2026-12-02)

- Data: product landing + FAQ (metafields), compare-at prices, SKU, category images, discount codes, spin prizes.
- Product page: landing, FAQ, sale prices, «Часто купують разом», «Ви переглядали», zoom, pill buy bar, low stock.
- Shop/collections: page header, toolbar (sort, density), 16 + «Завантажити ще», SEO text, «Варто знати»,
  brand pages (story video, promo grid, other brands), /brands, /categories; filters (price, stock, brand,
  form, purpose, features — fields of our own, filled by the import).
- Cart drawer: free-shipping bar, upsell, savings, promo code (Discounts collection, /api/discounts/validate).
- Global: search panel + /search with filters, sticky header, promo popup, spin wheel, cookie banner,
  wishlist, 404.
- Blog: header with search, topics, featured post, «Завантажити ще»; article with TOC, share, «Читайте також».
- Info pages: about-us, delivery-and-payment, contact (form), faqs, certificates, choice, production, uniq,
  reviews-about-us.

- Checkout (2026-12-02): /checkout like bh-checkout — Nova Poshta / Meest / Delivery directories (branch, postomat,
  courier), Ukrposhta by index; WayForPay card (test merchant), cash on delivery, bank transfer; promo code applied
  on the server and counted; stock taken off; /checkout/thank-you (paid, accepted, bank details, waiting, declined
  → retry or cash on delivery). Settings: global «Оформлення замовлення».

## Still different / not done

- [x] Checkout recovery: autosave, «Передзвоніть мені», Telegram alerts, resume link, «Повернення» (2026-12-02).
- [x] Admin dashboard and order panel with Nova Poshta waybills (2026-12-02).
- [ ] Order e-mails; bulk actions on the orders list (labels in one PDF).
- [x] «Більше — вигідніше»: shop-wide and per-product tiers, priced on the server (2026-12-02).
- [x] «Найвідповідніші» = the category's own product order (Categories.productOrder, from the Shopify collection order).
- [ ] Products in articles (`theme.products` metafield — no data), quick view, compare (off in the theme).
- [ ] Blog topics: Shopify articles have no tags.
- [x] Reviews: our own (Reviews collection, moderation, shop replies, stars on cards, AggregateRating).
