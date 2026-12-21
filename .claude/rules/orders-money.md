---
paths:
  - src/lib/checkout/**
  - src/lib/discounts/**
  - src/lib/orders/**
  - src/collections/Orders/**
  - src/lib/giftCards*
  - src/lib/bonuses*
  - src/lib/subscriptions*
  - src/lib/bundles*
  - src/lib/together*
  - src/lib/stock*
  - src/lib/checkbox*
  - src/components/admin/OrderPanel/**
  - src/components/checkout/**
---

<!-- Money, stock and order-state rules. Loaded when checkout, discounts, orders, gift cards, bonuses, subscriptions or stock code is opened. Details per feature: docs/FEATURES.md. -->

# Orders, money, stock

- Order state = lib/checkout/stageRules (THE rules, shared by OrderPanel, manage / bulk endpoints and tests). Orders'
  status / paymentStatus / amount have access.update false: change them only in server code that checks those rules.
- Prices, stock and promo codes are computed on the server (lib/checkout/placeOrder.server; its lines in orderLines /
  orderLines.server, the number in orderCreate.server, the card in orderPay.server; priceCartOnServer); the checkout
  sends expectedGoods and placeOrder answers 409 «Сума змінилась…» when its total is higher. MAX_LINE_QTY = 99 per line.
- SQLite has no real transactions: stock goes through lib/stock.server oneAtATime (takeStock / putBackStock inside
  editOrder; never returnStock there, it queues itself); certificate balances only through giftCards.server (one queue);
  refunds one at a time per order (refund.server executeRefund re-reads the order).
- A stock typed in the admin is a change to what the form loaded (lib/stock mergeStock, inventoryBase), so a sale
  isn't undone by «Зберегти».
- Sets keep their claim on the first line (lib/checkout/orderLines tagSets) so editOrder re-prices them; «Купують
  разом» defs have `must` = the main product. Order goods are shown only through lib/orders/composition orderComposition.
- Cash on delivery guard: lib/checkout/codGuard (shared verdict) + codGuard.server; a prepay order waits «pending».
- Card payments: a live shop without WAYFORPAY_SECRET_KEY offers no card (the public test secret would let anyone
  sign «Approved»), unless WAYFORPAY_TEST=1 (demo only).
- Fiscal receipts (lib/checkbox.server): discounts spread per line so lines = payment; order_id must be a UUID.
- Nova Poshta: names in Cyrillic (lib/checkout/npName), «Створити ТТН» sets «Відправлене»; no ТТН / «Відправлене» /
  «Отримане» before a card / bank / prepay order's money.
- Every rule about money / stock / status gets a vitest in the same commit; checkout changes → /check with smoke.
- Refactoring lib/discounts: run scripts/discounts-golden.ts (87 carts on a copy in data/smoke) before and after —
  the two JSON files must be identical.
