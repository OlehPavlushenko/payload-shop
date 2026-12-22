# Subscriptions («Підписка») — design (2026-12-09)

The owner's request (2026-12-09): «плагін підписок» means a buyer subscribes to a product, and then the money is
taken and the goods are sent automatically. It also covers how this looks on the shop and in the admin, and how
subscription orders are shown and marked. This file is the plan; the work queue is in docs/ROADMAP.md.

Research: Shopify Subscriptions, Recharge, Skio, Loop and WooCommerce Subscriptions; the DTC shops AG1, Huel, Grüns and
Seed; WayForPay, monobank and LiqPay docs; Visa / Mastercard subscription rules; EU 2023/2673. The sources are listed
at the end.

## Built (v1, 2026-12-09)

- Code: lib/subscriptions (rules, intervals, the browser's choice), lib/subscriptions.server (actions, the admin's
  manage endpoint), subscriptionStart.server (start, the orders hook), subscriptionKit.server (signed link, days),
  subscriptionRemind.server (reminders, the nightly job subscriptionsDaily), subscriptionView.server (box, page view),
  collections/Subscriptions,
  components/product/SubscribeChoice, components/subscription (cart line, the buyer's page), app/(app)/subscription,
  /account/subscriptions, components/admin/Subscriptions + SubscriptionPanel, «Підписка» as a built-in discount in
  lib/discounts (engine `subscription`, product class, priority over a tie).
- The discount applies per unit like other product discounts: the bigger one wins on a unit («Більше — вигідніше»
  doesn't stack with it).
- Not yet (v2): the token auto-charge, the buyer changing the address from their page, analytics «Підписки» and the
  dashboard tile, the first-order gift.

## Decision (user, 2026-12-09): v1 = confirm each delivery, auto-charge later

The token charge is documented, but a merchant usually has to ask WayForPay (and its bank) to switch on
merchant-initiated charges. So v1 works with what the shop already has:

1. Three days before the date, the buyer gets a message (Telegram / SMS / e-mail) with signed links: «Підтвердити ·
   Перенести · Пропустити».
2. «Підтвердити»:
   - **card** — a ready order page with one «Оплатити» button: the usual WayForPay Purchase, with 3-D Secure;
   - **cash on delivery** — the order is created as «Підтверджене».
3. No answer: a second reminder on the day. Then, depending on the setting, a manager call or skipping this delivery.

The subscription discount applies only to confirmed deliveries. The data model is the same as below, and
auto-charging by token (the next section) becomes a per-shop switch («Списувати автоматично») once WayForPay
enables it.

Why this suits v1:
- nothing new is needed from WayForPay;
- one flow for card and cash on delivery;
- every charge is confirmed by the buyer, which is the simplest consent;
- fewer parcels refused at the branch.

## Research 2026-12-22: how others set subscriptions up, and what we do

Sources are shop pages and vendor blogs found by web search (search summaries, pages not read in full): a direction, not
exact numbers.

| Who | Intervals | Discount |
|---|---|---|
| Instytutum (UA skincare) | 30 / 60 / 90 days | 20 / 15 / 10%, low-price line 10%; less while a general sale runs |
| Liki24 (UA pharmacy, vitamins) | every 1–4 months | up to 10% |
| Synergy Company (supplements) | 30 / 45 / 60 / 90 | 15% |
| Seeking Health (supplements) | 30 / 60 / 90 | not checked |
| Pure Encapsulations | not checked | 10% |
| Res-Q (supplements) | 90 days for the 3-pack | 25% usual, 40% on 3-packs |

Churn: 5–9% a month for supplements by different sources, 20–30% of subscribers leave in the first months; skip and pause
are said to keep people (vendor data).

**Answers to the questions of 2026-12-10**

1. **Which products:** what runs out and is taken all the time (supplements, collagen, omega, household refills). Not for
   sets, one-off courses and gifts. Ours: «Лише позначені в товарі» — keep.
2. **Where the periods come from:** the product, not the shop. A pack for 15 days → every 15 / 30 / 45 days with 1 / 2 / 3
   packs. Built (subPlans). The shop's 30 / 45 / 60 is only for products without a supply.
3. **A new product in a minute:** fill «Одна упаковка на, днів» and choose «Дозволити». Nothing else.
4. **The discount against the volume discount:** they don't add up, the bigger wins. Keep: two discounts at once are hard to
   explain and eat the margin. When a shop has both, the subscription percent must be at least the 3-pack percent, else
   subscribing saves nothing.
5. **First order:** no extra percent (people subscribe for it and leave). A small gift with the 2nd or 3rd delivery is better;
   build it only when a client asks.
6. **Skip / move / pause / cancel:** built, every delivery is confirmed by the buyer.

**CHOICE products can't be discounted (user 2026-12-22).** There a subscription sells convenience: 0%, a reminder in time,
free cancelling. An empty «Знижка за підписку» means 10%, so 0 has to be typed. The demo shows 3% and 5% on purpose (user, the
same day): the percent per product is «Підписка» in the product.

**No code is needed now.** v2 (auto-charge) waits for WayForPay to switch tokens on for the merchant.

Sources: [Instytutum](https://instytutum.ua/uk/auto-replenishment/), [Liki24](https://liki24.com/about/autoship-and-save/),
[Synergy](https://thesynergycompany.com/pages/subscribe-save), [Seeking Health](https://www.seekinghealth.com/pages/subscribe-and-save),
[Pure Encapsulations](https://pureforyou.com/pages/personalized-supplement-subscription), [Res-Q](https://www.res-q.com/auto-shipping.html),
[churn, eightx](https://eightx.co/blog/supplement-subscription-churn-rate-benchmark).

## How it works with auto-charge (v2, after WayForPay enables tokens)

1. **Signing up.** The buyer picks «Підписка −10 % · кожні 30 днів» on the product page and pays the first order
   by card as usual. WayForPay returns a card token (`recToken`). We keep only the token, never card data.
2. **Our own scheduler** creates a `subscriptions` record and runs every night:
   - 3 days before a delivery it reminds the buyer (Telegram, SMS or e-mail), with links to skip, move or cancel;
   - on the day it prices the box, takes stock and charges the token (WayForPay `CHARGE`, any amount).
3. **On success** the charge becomes an ordinary paid order marked «Підписка · №N»: Checkbox receipt, Nova Poshta
   label, the usual stages.
4. **If the charge fails**, the subscription is «Прострочена». We retry on day +1, +3 and +7 and send the buyer a pay
   link each time. After that the subscription pauses (it is not cancelled) and a manager is told.
5. **Cash on delivery:** no charge. The order is created 3 days before, the buyer confirms it with one tap, and a
   manager calls if nobody answers.

## Why our own scheduler, not WayForPay «регулярні платежі»

WayForPay's regular payments have a fixed amount and calendar periods only (monthly, not «every 30 days»). They also
run outside our system, so every skip, pause or change of quantity would have to be copied over through `regularApi`.

A token charge (`transactionType=CHARGE` + `recToken`) takes any amount and order reference each time. It runs without
CVV and without 3-D Secure (merchant-initiated). Our existing paths handle the rest: `serviceUrl`, settle and the
Checkbox receipt.

**Fallback:** if a charge asks for 3-D Secure (code 5100) or fails, the buyer gets a pay link.

**Second provider later:** monobank (wallet `cardToken` + `initiationKind: merchant`) is the best-documented
alternative.

**Ask WayForPay before building:**
1. Is tokenization / CHARGE switched on for the merchant? It may need a request and a bank review.
2. Are NON3DS token charges allowed, and are there limits on amount or frequency?
3. Can a ₴1 Verify give a token, so a subscription can start after a cash-on-delivery first order?

## Storefront

- **Product page: the buy box.** Two cards under the price:
  - «Разова покупка · 1 200 ₴»;
  - «Підписка · 1 080 ₴ — заощаджуєте 120 ₴ щоразу».
  - The interval select appears only on «Підписка». Its default comes from «Вистачає на» (landing.supply); the
    allowed intervals are set per product. Under it: «Пропустити, перенести чи скасувати — будь-коли» and a link
    «Як працює підписка».
  - The first subscription order may carry a gift: the shop's choice, using the existing 1 ₴ gift lines.
- **Cart and checkout.**
  - The line reads «Підписка · кожні 30 днів · −10 %», and the interval can be changed there.
  - Checkout adds an unticked consent box: the amount, the interval, the discount and how to cancel. We store the
    consent text version, the time and the IP.
  - Card or cash on delivery only, as the shop allows. The first order is placed by `placeOrder` as now.
- **Cabinet «Мої підписки».**
  - Each subscription shows the next date and the box.
  - Actions: skip the next one, change the date, change the interval, change the quantity, pause for 1 / 2 / 3
    months, resume, change the address or branch, cancel.
  - **Cancel:** one screen asks why («дорого / забагато / роблю перерву / інше»). It offers the matching
    alternative once — skip, pause or −X % on the next box — and «Все одно скасувати» stays plainly visible. A
    cancellation is two clicks at most, as card rules and the EU withdrawal button require.
  - The links in reminders are signed (HMAC, like the order Telegram links), so skip, move and cancel work without
    signing in.
- **Messages:** a reminder 3 days before, a confirmation after each charge, a failed-payment notice with a pay link,
  and a confirmation after a cancellation. They go out over the existing channels: e-mail (lib/emails.server), SMS
  (lib/sms.server) and the buyer's Telegram (lib/buyerTelegram.server).

## Admin

- **«Замовлення → Підписки»** (menu, job `orders`).
  - Tabs: Активні / На паузі / Прострочені / Скасовані. Search by phone, name or product.
  - Columns: buyer, the box, the interval, the next date, payment (card •••• 1234 / післяплата), status, orders count,
    revenue so far.
- **Subscription card.**
  - A timeline: created, reminders, charges, skips, pauses, failures, cancellation with its reason.
  - Actions: «Списати зараз», «Пропустити наступну», «Змінити дату», «Пауза / Відновити», «Скасувати». The box can
    be edited the same way as orders («Змінити товари»).
- **Orders.**
  - Badges «Підписка · перше» (the order that started it) and «Підписка · №3» (renewals), a link to the
    subscription, and a tab «Підписки» in the orders list.
  - A renewal is an ordinary order: the same stages, Nova Poshta, receipt and stock. The source is «Підписка», so
    analytics and channels see it.
- **Dashboard:** «Найближчі списання» shows the next 7 days, the number of boxes and the expected sum, and how many are
  overdue.
- **Analytics «Підписки»:**
  - active subscribers; new and cancelled in the period;
  - churn %, monthly revenue from subscriptions (MRR), average lifetime;
  - cancellation reasons, and how many were saved by the cancel screen.
- **Settings** («Оформлення замовлення → Підписки»): on/off (an app in «Додатки»), the default discount, the
  intervals, reminder days, the retry plan (+1 / +3 / +7), what happens after the last retry (pause), cash on
  delivery allowed (only for buyers who already have a received order), and the first-order gift.

## Data

`subscriptions` (new collection, job `orders`):
- status (active / paused / past_due / cancelled), pausedUntil, cancelReason;
- lines (product, variant, qty), interval days, discount %, nextDate;
- payment: kind card / cod, token (hidden, owner-only read, never in the API), card mask;
- contact, delivery (NP branch / address), originOrder, renewals (relationship to orders);
- consent {text version, at, ip}, failures {count, last error, next retry}, timeline (array).

`orders`: `subscription` (relationship), `subscriptionSeq` (1 = first).

Product fields: `subscription.enabled`, `intervals`, `discount` (empty = the shop's default).

Jobs: `subscriptionsDaily` runs nightly — reminders, then due charges and COD orders, then retries. All charges and
stock changes go through `oneAtATime`, as checkout does.

## Scope

**v1:** everything above, except what is listed in v2.

**v2:**
- prepaid plans (3 / 6 boxes);
- swap a product, and add a one-time product to the next box;
- change the card in the cabinet (Verify → new token);
- bulk actions (swap a discontinued product, skip all for a holiday);
- cohort retention charts and A/B tests of the cancel screen (with the A/B app);
- monobank as a second provider;
- gift subscriptions.

## Effort (rough)

- Data, settings and the scheduler with WayForPay CHARGE and retries: 2–3 days.
- Storefront (buy box, cart, checkout consent, cabinet, cancel flow, signed links, messages): 3 days.
- Admin (list, card, order badges, dashboard, analytics): 2–3 days.
- Tests (smoke + a fake WayForPay charge): 1 day.

The token test needs the merchant's test account with tokenization switched on.

## Sources

- **Shopify Subscriptions:** [buyer experience](https://help.shopify.com/en/manual/products/purchase-options/subscriptions/shopify-subscriptions/customer-experience), [settings](https://help.shopify.com/en/manual/products/purchase-options/subscriptions/shopify-subscriptions/manage-subscriptions/manage-app-settings).
- **Recharge:** [recovery](https://support.getrecharge.com/hc/en-us/articles/21158518425367-Building-a-Failed-Payment-Recovery-Strategy).
- **Skio:** [cancel flow](https://help.skio.com/docs/cancel-flow-best-practices), [tags](https://help.skio.com/docs/subscription-tags).
- **WooCommerce:** [retry](https://woocommerce.com/document/subscriptions/failed-payment-retry/).
- **WayForPay:** [Tokenization](https://wiki.wayforpay.com/en/view/852175), [Charge](https://wiki.wayforpay.com/en/view/852194), [Purchase / regularMode](https://wiki.wayforpay.com/en/view/852102).
- **monobank:** [wallet payment](https://monobank.ua/api-docs/acquiring/extras/tokens/post--api--merchant--wallet--payment).
- **Card rules:** [Visa subscription rules](https://usa.visa.com/content/dam/VCOM/global/support-legal/documents/visa-new-subscription-rules-flier.pdf), [Mastercard](https://www.mastercard.com/content/dam/mccom/shared/business/support/rules-pdfs/subscription_recurring-payments-and-negative-option-billing-merchants.pdf).
- **EU withdrawal button:** [overview](https://www.hoganlovells.com/en/publications/eu-consumer-protection-law-update-new-mandatory-withdrawal-button-what-online-traders-need-to-know).
- **DTC examples:** [Huel](https://huel.com/pages/huel-subscription-guide), [AG1](https://drinkag1.com/ag1-membership).
